import { Injectable } from '@nestjs/common';
import { AvailabilityStatus, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  LineupConflictError,
  LineupForbiddenError,
  LineupInputError,
  LineupNotFoundError,
} from './lineup.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const NOTE_MAX = 200;

export interface AddLineupSlotInput {
  actorUserId: bigint;
  lineupId: bigint;
  sessionRoleId: bigint;
  /** 비우면 "아직 미정"이다. 빈 자리 자체가 의미를 가지므로 행을 만든다. */
  userId?: bigint | null;
  note?: string | null;
}

export interface AssignLineupSlotInput {
  actorUserId: bigint;
  lineupId: bigint;
  lineupSlotId: bigint;
  userId: bigint | null;
  note?: string | null;
}

/** 배정 결과에 함께 실어 보내는 가용성 경고. 저장을 막지 않는다. */
export interface AvailabilityWarning {
  status: AvailabilityStatus;
  note: string | null;
}

/**
 * `LineupSlot`은 역할 한 자리다. `user_id`가 `NULL`이면 "아직 미정"이며
 * 활성 유일 인덱스에서 NULL이 중복 허용되므로 같은 역할의 빈 자리를 여럿 둘 수 있다.
 *
 * **가용성은 경고이지 제약이 아니다**(§5.3). `UNAVAILABLE`·`MAYBE`인 사람을 배정해도
 * 저장을 막지 않고 경고만 함께 돌려준다. 시스템이 막으면 "시스템 밖에서 정하고
 * 나중에 입력"이 되어 데이터가 죽기 때문이다.
 */
@Injectable()
export class LineupSlotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async add(
    input: AddLineupSlotInput,
  ): Promise<{ lineupSlotId: bigint; warning: AvailabilityWarning | null }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.lineupId, 'lineupId');
    this.validateId(input.sessionRoleId, 'sessionRoleId');
    const userId = input.userId ?? null;
    if (userId !== null) this.validateId(userId, 'userId');
    const note = this.normalizeNote(input.note);

    return this.prisma.$transaction(
      async (transaction) => {
        const context = await this.requireLeaderForLineup(
          transaction,
          input.actorUserId,
          input.lineupId,
        );
        await this.requireOwnedRole(transaction, context.worshipTeamId, input.sessionRoleId);
        if (userId !== null) {
          await this.requireActiveUser(transaction, userId);
          await this.requireSlotAvailable(
            transaction,
            input.lineupId,
            input.sessionRoleId,
            userId,
            null,
          );
        }

        const created = await transaction.lineupSlot.create({
          data: {
            lineup_id: input.lineupId,
            session_role_id: input.sessionRoleId,
            user_id: userId,
            note,
          },
          select: { id: true },
        });

        return {
          lineupSlotId: created.id,
          warning: await this.availabilityWarning(
            transaction,
            context.worshipTeamId,
            userId,
            context.scheduledAt,
          ),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** 자리에 사람을 넣거나 뺀다. `userId`가 `null`이면 다시 미정으로 되돌린다. */
  async assign(input: AssignLineupSlotInput): Promise<{ warning: AvailabilityWarning | null }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.lineupId, 'lineupId');
    this.validateId(input.lineupSlotId, 'lineupSlotId');
    if (input.userId !== null) this.validateId(input.userId, 'userId');
    const note = this.normalizeNoteOptional(input.note);

    return this.prisma.$transaction(
      async (transaction) => {
        const context = await this.requireLeaderForLineup(
          transaction,
          input.actorUserId,
          input.lineupId,
        );

        const slot = await transaction.lineupSlot.findFirst({
          where: { id: input.lineupSlotId, lineup_id: input.lineupId, deleted_at: null },
          select: { session_role_id: true },
        });
        if (slot === null) throw new LineupNotFoundError('편성 자리를 찾을 수 없습니다.');

        if (input.userId !== null) {
          await this.requireActiveUser(transaction, input.userId);
          await this.requireSlotAvailable(
            transaction,
            input.lineupId,
            slot.session_role_id,
            input.userId,
            input.lineupSlotId,
          );
        }

        await transaction.lineupSlot.updateMany({
          where: { id: input.lineupSlotId, deleted_at: null },
          data: {
            user_id: input.userId,
            ...(note === undefined ? {} : { note }),
          },
        });

        return {
          warning: await this.availabilityWarning(
            transaction,
            context.worshipTeamId,
            input.userId,
            context.scheduledAt,
          ),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async remove(
    input: { actorUserId: bigint; lineupId: bigint; lineupSlotId: bigint },
    now: Date,
  ): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.lineupId, 'lineupId');
    this.validateId(input.lineupSlotId, 'lineupSlotId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForLineup(transaction, input.actorUserId, input.lineupId);
        const updated = await transaction.lineupSlot.updateMany({
          where: { id: input.lineupSlotId, lineup_id: input.lineupId, deleted_at: null },
          data: { deleted_at: now },
        });
        if (updated.count === 0) {
          throw new LineupNotFoundError('편성 자리를 찾을 수 없습니다.');
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * 해당 날짜에 본인이 밝힌 가용성. `AVAILABLE`이거나 입력이 없으면 경고가 없다.
   * 날짜 비교는 `Praise.scheduled_at`의 Asia/Seoul 날짜 부분과 맞춘다.
   */
  private async availabilityWarning(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
    userId: bigint | null,
    scheduledAt: Date,
  ): Promise<AvailabilityWarning | null> {
    if (userId === null) return null;

    const availability = await transaction.availability.findFirst({
      where: {
        worship_team_id: worshipTeamId,
        user_id: userId,
        target_date: this.toDateOnly(scheduledAt),
        deleted_at: null,
      },
      select: { status: true, note: true },
    });
    if (availability === null || availability.status === AvailabilityStatus.AVAILABLE) {
      return null;
    }
    return { status: availability.status, note: availability.note };
  }

  private toDateOnly(value: Date): Date {
    const seoul = new Date(value.getTime() + 9 * 60 * 60 * 1000);
    return new Date(
      Date.UTC(seoul.getUTCFullYear(), seoul.getUTCMonth(), seoul.getUTCDate(), 0, 0, 0, 0),
    );
  }

  private async requireLeaderForLineup(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    lineupId: bigint,
  ): Promise<{ worshipTeamId: bigint; scheduledAt: Date }> {
    const lineup = await transaction.lineup.findFirst({
      where: { id: lineupId, deleted_at: null },
      select: { praise: { select: { worship_team_id: true, scheduled_at: true } } },
    });
    if (lineup === null) throw new LineupNotFoundError('편성을 찾을 수 없습니다.');

    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId: lineup.praise.worship_team_id,
    });
    if (!allowed) throw new LineupForbiddenError('편성을 관리할 권한이 없습니다.');

    return {
      worshipTeamId: lineup.praise.worship_team_id,
      scheduledAt: lineup.praise.scheduled_at,
    };
  }

  private async requireOwnedRole(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
    sessionRoleId: bigint,
  ): Promise<void> {
    const role = await transaction.sessionRole.findFirst({
      where: { id: sessionRoleId, worship_team_id: worshipTeamId, deleted_at: null },
      select: { id: true },
    });
    if (role === null) throw new LineupNotFoundError('세션 역할을 찾을 수 없습니다.');
  }

  /**
   * 배정 대상은 활성 User면 된다. `WorshipTeamMember` 소속을 요구하지 않는다 —
   * 객원 연주자를 부르는 일이 흔하기 때문이다(정책 §9.10).
   */
  private async requireActiveUser(
    transaction: Prisma.TransactionClient,
    userId: bigint,
  ): Promise<void> {
    const user = await transaction.user.findFirst({
      where: { id: userId, deleted_at: null },
      select: { id: true },
    });
    if (user === null) throw new LineupNotFoundError('사용자를 찾을 수 없습니다.');
  }

  private async requireSlotAvailable(
    transaction: Prisma.TransactionClient,
    lineupId: bigint,
    sessionRoleId: bigint,
    userId: bigint,
    excludeSlotId: bigint | null,
  ): Promise<void> {
    const duplicate = await transaction.lineupSlot.findFirst({
      where: {
        lineup_id: lineupId,
        session_role_id: sessionRoleId,
        user_id: userId,
        deleted_at: null,
        ...(excludeSlotId === null ? {} : { id: { not: excludeSlotId } }),
      },
      select: { id: true },
    });
    if (duplicate !== null) {
      throw new LineupConflictError('같은 역할에 이미 배정된 사람입니다.');
    }
  }

  private normalizeNote(value: string | null | undefined): string | null {
    const normalized = this.normalizeNoteOptional(value);
    return normalized === undefined ? null : normalized;
  }

  private normalizeNoteOptional(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new LineupInputError('note는 문자열이어야 합니다.');
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > NOTE_MAX) {
      throw new LineupInputError(`note는 ${NOTE_MAX}자 이하여야 합니다.`);
    }
    return trimmed;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new LineupInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
