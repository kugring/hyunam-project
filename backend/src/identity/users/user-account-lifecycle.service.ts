import { Injectable } from '@nestjs/common';
import { CafeAccountType, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  UserAccountLifecycleConflictError,
  UserAccountLifecycleForbiddenError,
  UserAccountLifecycleInputError,
  UserAccountLifecycleNotFoundError,
} from './user-account-lifecycle.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const RESTORE_LEVEL = 100;

export interface UserAccountLifecycleInput {
  actorUserId: bigint;
  targetUserId: bigint;
}

interface LinkedCafeAccount {
  id: bigint;
  account_type: CafeAccountType;
  user_id: bigint | null;
  pin_lookup: string;
}

@Injectable()
export class UserAccountLifecycleService {
  constructor(private readonly prisma: PrismaService) {}

  async deleteUser(
    input: UserAccountLifecycleInput,
    now = new Date(),
  ): Promise<void> {
    this.validateInput(input, now);
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          await this.requireLevel100Actor(transaction, input.actorUserId);
          const user = await transaction.user.findFirst({
            where: { id: input.targetUserId, deleted_at: null },
            select: { id: true },
          });
          if (user === null) {
            throw new UserAccountLifecycleNotFoundError('활성 User를 찾을 수 없습니다.');
          }
          const accounts = await transaction.cafeAccount.findMany({
            where: {
              account_type: CafeAccountType.USER,
              user_id: user.id,
              deleted_at: null,
            },
            select: {
              id: true,
              account_type: true,
              user_id: true,
              pin_lookup: true,
            },
          });
          const userUpdate = await transaction.user.updateMany({
            where: { id: user.id, deleted_at: null },
            data: { deleted_at: now },
          });
          if (userUpdate.count !== 1) {
            throw new UserAccountLifecycleConflictError('User 삭제 경쟁이 발생했습니다.');
          }
          await transaction.userSession.updateMany({
            where: { user_id: user.id, deleted_at: null },
            data: { deleted_at: now },
          });
          const accountUpdate = await transaction.cafeAccount.updateMany({
            where: {
              account_type: CafeAccountType.USER,
              user_id: user.id,
              deleted_at: null,
            },
            data: { deleted_at: now },
          });
          if (accountUpdate.count !== accounts.length) {
            throw new UserAccountLifecycleConflictError(
              '개인 CafeAccount 연동 삭제 경쟁이 발생했습니다.',
            );
          }
          await this.writeUserAvailabilityRecords(
            transaction,
            input.actorUserId,
            user.id,
            accounts,
            now,
            true,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async restoreUser(
    input: UserAccountLifecycleInput,
    now = new Date(),
  ): Promise<void> {
    this.validateInput(input, now);
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          await this.requireLevel100Actor(transaction, input.actorUserId);
          const user = await transaction.user.findFirst({
            where: {
              id: input.targetUserId,
              deleted_at: { not: null },
              churchPosition: { deleted_at: null },
            },
            select: { id: true, deleted_at: true },
          });
          if (user?.deleted_at === null || user?.deleted_at === undefined) {
            throw new UserAccountLifecycleNotFoundError(
              '복원 가능한 삭제 User와 활성 직책을 찾을 수 없습니다.',
            );
          }
          const accounts = await transaction.cafeAccount.findMany({
            where: {
              account_type: CafeAccountType.USER,
              user_id: user.id,
              deleted_at: user.deleted_at,
            },
            select: {
              id: true,
              account_type: true,
              user_id: true,
              pin_lookup: true,
            },
          });
          if (accounts.length > 1) {
            throw new UserAccountLifecycleConflictError(
              '같은 삭제 시각의 개인 CafeAccount가 둘 이상입니다.',
            );
          }
          await this.requireNoRestoreConflict(transaction, user.id, accounts);
          const userUpdate = await transaction.user.updateMany({
            where: { id: user.id, deleted_at: user.deleted_at },
            data: { deleted_at: null },
          });
          if (userUpdate.count !== 1) {
            throw new UserAccountLifecycleConflictError('User 복원 경쟁이 발생했습니다.');
          }
          if (accounts.length === 1) {
            const accountUpdate = await transaction.cafeAccount.updateMany({
              where: { id: accounts[0].id, deleted_at: user.deleted_at },
              data: { deleted_at: null },
            });
            if (accountUpdate.count !== 1) {
              throw new UserAccountLifecycleConflictError(
                '개인 CafeAccount 연동 복원 경쟁이 발생했습니다.',
              );
            }
          }
          await this.writeUserAvailabilityRecords(
            transaction,
            input.actorUserId,
            user.id,
            accounts,
            now,
            false,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  private async requireNoRestoreConflict(
    transaction: Prisma.TransactionClient,
    userId: bigint,
    accounts: LinkedCafeAccount[],
  ): Promise<void> {
    const account = accounts[0];
    const conflict = await transaction.cafeAccount.findFirst({
      where: {
        deleted_at: null,
        OR: [
          { account_type: CafeAccountType.USER, user_id: userId },
          ...(account === undefined ? [] : [{ pin_lookup: account.pin_lookup }]),
        ],
      },
      select: { id: true },
    });
    if (conflict !== null) {
      throw new UserAccountLifecycleConflictError(
        '개인 CafeAccount 소유자 또는 PIN 충돌로 User를 복원할 수 없습니다.',
      );
    }
  }

  private async requireLevel100Actor(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
  ): Promise<void> {
    const actor = await transaction.user.findFirst({
      where: {
        id: actorUserId,
        deleted_at: null,
        churchPosition: { deleted_at: null },
      },
      select: { churchPosition: { select: { authority_level: true } } },
    });
    if (actor === null || actor.churchPosition.authority_level < RESTORE_LEVEL) {
      throw new UserAccountLifecycleForbiddenError('현재 직책 레벨 100 이상이 필요합니다.');
    }
  }

  private async writeUserAvailabilityRecords(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    userId: bigint,
    accounts: LinkedCafeAccount[],
    now: Date,
    deleting: boolean,
  ): Promise<void> {
    const userEvent = deleting ? 'USER_DELETED' : 'USER_RESTORED';
    const accountEvent = deleting ? 'CAFE_ACCOUNT_DELETED' : 'CAFE_ACCOUNT_RESTORED';
    await transaction.auditLog.create({
      data: {
        actor_user_id: actorUserId,
        action: userEvent,
        target_type: 'USER',
        target_id: userId,
        occurred_at: now,
        metadata: { linkedCafeAccountCount: accounts.length },
      },
    });
    await transaction.outboxEvent.create({
      data: {
        aggregate_type: 'USER',
        aggregate_id: userId,
        event_type: userEvent,
        payload: { userId: userId.toString(10), occurredAt: now.toISOString() },
      },
    });
    for (const account of accounts) {
      await transaction.auditLog.create({
        data: {
          actor_user_id: actorUserId,
          action: accountEvent,
          target_type: 'CAFE_ACCOUNT',
          target_id: account.id,
          occurred_at: now,
          metadata: {
            accountType: account.account_type,
            ownerId: userId.toString(10),
            source: userEvent,
          },
        },
      });
      await transaction.outboxEvent.create({
        data: {
          aggregate_type: 'CAFE_ACCOUNT',
          aggregate_id: account.id,
          event_type: accountEvent,
          payload: {
            cafeAccountId: account.id.toString(10),
            accountType: account.account_type,
            occurredAt: now.toISOString(),
          },
        },
      });
    }
  }

  private validateInput(input: UserAccountLifecycleInput, now: Date): void {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.targetUserId, 'targetUserId');
    if (Number.isNaN(now.getTime())) {
      throw new UserAccountLifecycleInputError('처리 시각이 유효하지 않습니다.');
    }
  }

  private validateId(id: bigint, name: string): void {
    if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new UserAccountLifecycleInputError(`${name}은 양의 signed BIGINT여야 합니다.`);
    }
  }

  private rethrowMutationError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new UserAccountLifecycleConflictError('User 또는 CafeAccount 복원 충돌입니다.');
    }
    throw error;
  }
}
