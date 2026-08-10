import { Injectable } from '@nestjs/common';
import { CafeAccountType, CafeLedgerAccountType, Prisma, TeamType } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  CafeAccountConflictError,
  CafeAccountInputError,
  CafeAccountNotFoundError,
  CafeAccountOwnerUnavailableError,
  CafeAccountPinCollisionError,
} from './cafe-account.errors';
import { PinCredentialInputError, PinCredentialService } from './pin-credential.service';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const PIN_CANDIDATE_LIMIT = 100;

export interface CreateUserCafeAccountInput {
  actorUserId: bigint;
  userId: bigint;
  birthYearSuffix: string;
  displayName?: string;
  isKeeper?: boolean;
}

export interface CreateTeamCafeAccountInput {
  actorUserId: bigint;
  teamId: bigint;
  displayName: string;
}

export interface CafeAccountIdentityInput {
  actorUserId: bigint;
  cafeAccountId: bigint;
}

export interface CreatedCafeAccount {
  cafeAccountId: bigint;
  accountType: CafeAccountType;
  ownerId: bigint;
  displayName: string;
  temporaryPin: string;
  usedCollisionFallback: boolean;
}

export interface ProvisionedCafeAccount extends CreatedCafeAccount {
  walletId: bigint;
}

export interface ChangedCafeAccountPin {
  cafeAccountId: bigint;
  pinChangeRequired: boolean;
}

interface PinCandidate {
  pin: string;
  lookup: string;
  usedCollisionFallback: boolean;
}

interface CafeAccountRecord {
  id: bigint;
  account_type: CafeAccountType;
  user_id: bigint | null;
  team_id: bigint | null;
  display_name: string;
  pin_lookup: string;
  pin_change_required: boolean;
  is_keeper: boolean;
  deleted_at: Date | null;
}

@Injectable()
export class CafeAccountLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pinCredential: PinCredentialService,
  ) {}

  async createUserAccount(
    input: CreateUserCafeAccountInput,
  ): Promise<ProvisionedCafeAccount> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.userId, 'userId');
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const [actor, user] = await Promise.all([
            this.findActiveUser(transaction, input.actorUserId),
            transaction.user.findFirst({
              where: { id: input.userId, deleted_at: null },
              select: { id: true, name: true, nickname: true, phone_number: true },
            }),
          ]);
          if (actor === null) throw new CafeAccountOwnerUnavailableError('활성 actor가 필요합니다.');
          if (user === null) {
            throw new CafeAccountOwnerUnavailableError('활성 개인 계정 소유자를 찾을 수 없습니다.');
          }
          await this.requireNoAccountHistory(transaction, CafeAccountType.USER, user.id);
          const initialPin = this.pinCredential.initialUserPin(
            input.birthYearSuffix,
            user.phone_number,
          );
          const candidate = await this.findAvailablePin(transaction, initialPin);
          const pinHash = await this.pinCredential.hash(candidate.pin);
          const displayName = this.normalizeDisplayName(
            input.displayName ?? user.nickname ?? user.name,
          );
          const account = await transaction.cafeAccount.create({
            data: {
              account_type: CafeAccountType.USER,
              user_id: user.id,
              team_id: null,
              display_name: displayName,
              pin_hash: pinHash,
              pin_lookup: candidate.lookup,
              pin_change_required: true,
              is_keeper: input.isKeeper ?? false,
            },
            select: { id: true },
          });
          const walletId = await this.provisionWallet(
            transaction,
            account.id,
            displayName,
          );
          return {
            cafeAccountId: account.id,
            walletId,
            accountType: CafeAccountType.USER,
            ownerId: user.id,
            displayName,
            temporaryPin: candidate.pin,
            usedCollisionFallback: candidate.usedCollisionFallback,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async createTeamAccount(
    input: CreateTeamCafeAccountInput,
  ): Promise<ProvisionedCafeAccount> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.teamId, 'teamId');
    const displayName = this.normalizeDisplayName(input.displayName);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const [actor, team] = await Promise.all([
            this.findActiveUser(transaction, input.actorUserId),
            transaction.team.findFirst({
              where: { id: input.teamId, deleted_at: null },
              select: { id: true, team_type: true },
            }),
          ]);
          if (actor === null) throw new CafeAccountOwnerUnavailableError('활성 actor가 필요합니다.');
          if (team === null || !Object.values(TeamType).includes(team.team_type)) {
            throw new CafeAccountOwnerUnavailableError('활성 Team 계정 소유자를 찾을 수 없습니다.');
          }
          await this.requireNoAccountHistory(transaction, CafeAccountType.TEAM, team.id);
          const candidate = await this.findAvailablePin(transaction);
          const pinHash = await this.pinCredential.hash(candidate.pin);
          const account = await transaction.cafeAccount.create({
            data: {
              account_type: CafeAccountType.TEAM,
              user_id: null,
              team_id: team.id,
              display_name: displayName,
              pin_hash: pinHash,
              pin_lookup: candidate.lookup,
              pin_change_required: true,
              is_keeper: false,
            },
            select: { id: true },
          });
          const walletId = await this.provisionWallet(
            transaction,
            account.id,
            displayName,
          );
          return {
            cafeAccountId: account.id,
            walletId,
            accountType: CafeAccountType.TEAM,
            ownerId: team.id,
            displayName,
            temporaryPin: candidate.pin,
            usedCollisionFallback: candidate.usedCollisionFallback,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async updateAccount(input: {
    actorUserId: bigint;
    cafeAccountId: bigint;
    displayName?: string;
    isKeeper?: boolean;
  }): Promise<void> {
    this.validateIdentity({
      actorUserId: input.actorUserId,
      cafeAccountId: input.cafeAccountId,
    });
    if (input.displayName === undefined && input.isKeeper === undefined) {
      throw new CafeAccountInputError('수정할 내용이 없습니다.');
    }
    const displayName =
      input.displayName === undefined
        ? undefined
        : this.normalizeDisplayName(input.displayName);

    try {
      await this.prisma.$transaction(
        async (transaction) => {
          const [actor, account] = await Promise.all([
            this.findActiveUser(transaction, input.actorUserId),
            this.findAccount(transaction, input.cafeAccountId, true),
          ]);
          if (actor === null) throw new CafeAccountOwnerUnavailableError('활성 actor가 필요합니다.');
          if (account === null) throw new CafeAccountNotFoundError('활성 CafeAccount가 없습니다.');
          if (input.isKeeper !== undefined && account.account_type !== CafeAccountType.USER) {
            throw new CafeAccountInputError('Team 계정은 카페지기가 될 수 없습니다.');
          }
          const updated = await transaction.cafeAccount.updateMany({
            where: { id: account.id, deleted_at: null },
            data: {
              ...(displayName === undefined ? {} : { display_name: displayName }),
              ...(input.isKeeper === undefined ? {} : { is_keeper: input.isKeeper }),
            },
          });
          if (updated.count !== 1) {
            throw new CafeAccountConflictError('계정 수정 경쟁이 발생했습니다.');
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async changePin(cafeAccountId: bigint, newPin: string): Promise<ChangedCafeAccountPin> {
    this.validateId(cafeAccountId, 'cafeAccountId');
    const lookup = this.pinCredential.lookup(newPin);
    const pinHash = await this.pinCredential.hash(newPin);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const account = await transaction.cafeAccount.findFirst({
            where: { id: cafeAccountId, deleted_at: null },
            select: { id: true },
          });
          if (account === null) throw new CafeAccountNotFoundError('활성 CafeAccount가 없습니다.');
          const collision = await transaction.cafeAccount.findFirst({
            where: { pin_lookup: lookup, deleted_at: null },
            select: { id: true },
          });
          if (collision !== null) {
            throw new CafeAccountPinCollisionError('이미 사용 중인 PIN입니다.');
          }
          const updated = await transaction.cafeAccount.updateMany({
            where: { id: account.id, deleted_at: null },
            data: { pin_hash: pinHash, pin_lookup: lookup, pin_change_required: false },
          });
          if (updated.count !== 1) throw new CafeAccountConflictError('PIN 변경 경쟁이 발생했습니다.');
          return { cafeAccountId: account.id, pinChangeRequired: false };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async reissuePin(
    input: CafeAccountIdentityInput,
    now = new Date(),
  ): Promise<CreatedCafeAccount> {
    this.validateIdentity(input);
    this.validateNow(now);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const [actor, account] = await Promise.all([
            this.findActiveUser(transaction, input.actorUserId),
            this.findAccount(transaction, input.cafeAccountId, true),
          ]);
          if (actor === null) throw new CafeAccountOwnerUnavailableError('활성 actor가 필요합니다.');
          if (account === null) throw new CafeAccountNotFoundError('활성 CafeAccount가 없습니다.');
          const candidate = await this.findAvailablePin(transaction);
          const pinHash = await this.pinCredential.hash(candidate.pin);
          const updated = await transaction.cafeAccount.updateMany({
            where: { id: account.id, deleted_at: null },
            data: {
              pin_hash: pinHash,
              pin_lookup: candidate.lookup,
              pin_change_required: true,
            },
          });
          if (updated.count !== 1) throw new CafeAccountConflictError('PIN 재발급 경쟁이 발생했습니다.');
          await transaction.auditLog.create({
            data: {
              actor_user_id: input.actorUserId,
              action: 'CAFE_ACCOUNT_PIN_REISSUED',
              target_type: 'CAFE_ACCOUNT',
              target_id: account.id,
              occurred_at: now,
              metadata: { pinChangeRequired: true },
            },
          });
          return {
            cafeAccountId: account.id,
            accountType: account.account_type,
            ownerId: this.ownerId(account),
            displayName: account.display_name,
            temporaryPin: candidate.pin,
            usedCollisionFallback: candidate.usedCollisionFallback,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async delete(input: CafeAccountIdentityInput, now = new Date()): Promise<void> {
    this.validateIdentity(input);
    this.validateNow(now);
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          const [actor, account] = await Promise.all([
            this.findActiveUser(transaction, input.actorUserId),
            this.findAccount(transaction, input.cafeAccountId, true),
          ]);
          if (actor === null) throw new CafeAccountOwnerUnavailableError('활성 actor가 필요합니다.');
          if (account === null) throw new CafeAccountNotFoundError('활성 CafeAccount가 없습니다.');
          const updated = await transaction.cafeAccount.updateMany({
            where: { id: account.id, deleted_at: null },
            data: { deleted_at: now },
          });
          if (updated.count !== 1) throw new CafeAccountConflictError('계정 삭제 경쟁이 발생했습니다.');
          await this.writeAvailabilityRecords(transaction, input.actorUserId, account, now, true);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async restore(input: CafeAccountIdentityInput, now = new Date()): Promise<void> {
    this.validateIdentity(input);
    this.validateNow(now);
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          const [actor, account] = await Promise.all([
            this.findActiveUser(transaction, input.actorUserId),
            this.findAccount(transaction, input.cafeAccountId, false),
          ]);
          if (actor === null) throw new CafeAccountOwnerUnavailableError('활성 actor가 필요합니다.');
          if (account === null) throw new CafeAccountNotFoundError('삭제 CafeAccount가 없습니다.');
          await this.requireActiveOwner(transaction, account);
          const conflict = await transaction.cafeAccount.findFirst({
            where: {
              deleted_at: null,
              OR: [
                { pin_lookup: account.pin_lookup },
                ...(account.account_type === CafeAccountType.USER
                  ? [{ account_type: CafeAccountType.USER, user_id: account.user_id }]
                  : [{ account_type: CafeAccountType.TEAM, team_id: account.team_id }]),
              ],
            },
            select: { id: true },
          });
          if (conflict !== null) {
            throw new CafeAccountConflictError('소유자 또는 PIN 활성 충돌로 복원할 수 없습니다.');
          }
          const updated = await transaction.cafeAccount.updateMany({
            where: { id: account.id, deleted_at: { not: null } },
            data: { deleted_at: null },
          });
          if (updated.count !== 1) throw new CafeAccountConflictError('계정 복원 경쟁이 발생했습니다.');
          await this.writeAvailabilityRecords(transaction, input.actorUserId, account, now, false);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  private async provisionWallet(
    transaction: Prisma.TransactionClient,
    cafeAccountId: bigint,
    displayName: string,
  ): Promise<bigint> {
    const customerLedgerAccount = await transaction.cafeLedgerAccount.create({
      data: {
        account_type: CafeLedgerAccountType.CUSTOMER_WALLET,
        cafe_wallet_id: null,
        name: displayName,
      },
      select: { id: true },
    });
    const wallet = await transaction.cafeWallet.create({
      data: {
        cafe_account_id: cafeAccountId,
        customer_ledger_account_id: customerLedgerAccount.id,
        balance: 0n,
        version: 0n,
      },
      select: { id: true },
    });
    const linked = await transaction.cafeLedgerAccount.updateMany({
      where: {
        id: customerLedgerAccount.id,
        account_type: CafeLedgerAccountType.CUSTOMER_WALLET,
        cafe_wallet_id: null,
        deleted_at: null,
      },
      data: { cafe_wallet_id: wallet.id },
    });
    if (linked.count !== 1) {
      throw new CafeAccountConflictError('고객 지갑 원장 계정 연결 경쟁이 발생했습니다.');
    }
    return wallet.id;
  }

  private async findAvailablePin(
    transaction: Prisma.TransactionClient,
    initialPin?: string,
  ): Promise<PinCandidate> {
    for (let attempt = 0; attempt < PIN_CANDIDATE_LIMIT; attempt += 1) {
      const pin = attempt === 0 && initialPin !== undefined
        ? initialPin
        : this.pinCredential.randomTemporaryPin();
      const lookup = this.pinCredential.lookup(pin);
      const collision = await transaction.cafeAccount.findFirst({
        where: { pin_lookup: lookup, deleted_at: null },
        select: { id: true },
      });
      if (collision === null) {
        return {
          pin,
          lookup,
          usedCollisionFallback: attempt > 0,
        };
      }
    }
    throw new CafeAccountPinCollisionError('사용 가능한 임시 PIN을 생성하지 못했습니다.');
  }

  private async requireNoAccountHistory(
    transaction: Prisma.TransactionClient,
    accountType: CafeAccountType,
    ownerId: bigint,
  ): Promise<void> {
    const history = await transaction.cafeAccount.findFirst({
      where: {
        account_type: accountType,
        ...(accountType === CafeAccountType.USER ? { user_id: ownerId } : { team_id: ownerId }),
      },
      orderBy: { created_at: 'desc' },
      select: { id: true, deleted_at: true },
    });
    if (history !== null) {
      throw new CafeAccountConflictError(
        history.deleted_at === null
          ? '소유자의 활성 CafeAccount가 이미 있습니다.'
          : '삭제 CafeAccount는 복원 경로를 사용해야 합니다.',
      );
    }
  }

  private findAccount(
    transaction: Prisma.TransactionClient,
    accountId: bigint,
    active: boolean,
  ): Promise<CafeAccountRecord | null> {
    return transaction.cafeAccount.findFirst({
      where: { id: accountId, deleted_at: active ? null : { not: null } },
      select: {
        id: true,
        account_type: true,
        user_id: true,
        team_id: true,
        display_name: true,
        pin_lookup: true,
        pin_change_required: true,
        is_keeper: true,
        deleted_at: true,
      },
    });
  }

  private async requireActiveOwner(
    transaction: Prisma.TransactionClient,
    account: CafeAccountRecord,
  ): Promise<void> {
    if (account.account_type === CafeAccountType.USER && account.user_id !== null) {
      if ((await this.findActiveUser(transaction, account.user_id)) !== null) return;
    }
    if (account.account_type === CafeAccountType.TEAM && account.team_id !== null) {
      const team = await transaction.team.findFirst({
        where: { id: account.team_id, deleted_at: null },
        select: { id: true },
      });
      if (team !== null) return;
    }
    throw new CafeAccountOwnerUnavailableError('활성 CafeAccount 소유자가 필요합니다.');
  }

  private findActiveUser(transaction: Prisma.TransactionClient, userId: bigint) {
    return transaction.user.findFirst({
      where: { id: userId, deleted_at: null },
      select: { id: true },
    });
  }

  private writeAvailabilityRecords(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    account: CafeAccountRecord,
    now: Date,
    deleting: boolean,
  ): Promise<unknown[]> {
    const eventType = deleting ? 'CAFE_ACCOUNT_DELETED' : 'CAFE_ACCOUNT_RESTORED';
    return Promise.all([
      transaction.auditLog.create({
        data: {
          actor_user_id: actorUserId,
          action: eventType,
          target_type: 'CAFE_ACCOUNT',
          target_id: account.id,
          occurred_at: now,
          metadata: {
            accountType: account.account_type,
            ownerId: this.ownerId(account).toString(10),
          },
        },
      }),
      transaction.outboxEvent.create({
        data: {
          aggregate_type: 'CAFE_ACCOUNT',
          aggregate_id: account.id,
          event_type: eventType,
          payload: {
            cafeAccountId: account.id.toString(10),
            accountType: account.account_type,
            occurredAt: now.toISOString(),
          },
        },
      }),
    ]);
  }

  private ownerId(account: CafeAccountRecord): bigint {
    const ownerId = account.account_type === CafeAccountType.USER
      ? account.user_id
      : account.team_id;
    if (ownerId === null) {
      throw new CafeAccountConflictError('CafeAccount 소유자 불변식이 깨졌습니다.');
    }
    return ownerId;
  }

  private normalizeDisplayName(value: string): string {
    const normalized = value.trim();
    if (normalized.length === 0 || normalized.length > 150) {
      throw new CafeAccountInputError('displayName은 1~150자여야 합니다.');
    }
    return normalized;
  }

  private validateIdentity(input: CafeAccountIdentityInput): void {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.cafeAccountId, 'cafeAccountId');
  }

  private validateId(id: bigint, name: string): void {
    if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new CafeAccountInputError(`${name}은 양의 signed BIGINT여야 합니다.`);
    }
  }

  private validateNow(now: Date): void {
    if (Number.isNaN(now.getTime())) {
      throw new CafeAccountInputError('처리 시각이 유효하지 않습니다.');
    }
  }

  private rethrowMutationError(error: unknown): never {
    if (error instanceof PinCredentialInputError) throw error;
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new CafeAccountConflictError('활성 소유자 또는 PIN 고유성 충돌입니다.');
    }
    throw error;
  }
}
