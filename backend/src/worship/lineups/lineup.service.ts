import { Injectable } from '@nestjs/common';
import { LineupStatus, Prisma } from '@prisma/client';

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

export interface CreateLineupInput {
  actorUserId: bigint;
  praiseId: bigint;
  note?: string | null;
}

export interface UpdateLineupInput {
  actorUserId: bigint;
  lineupId: bigint;
  status?: LineupStatus;
  note?: string | null;
}

/**
 * `Lineup`은 예배 1회의 역할↔사람 배정표다. `Praise` 1개당 1개다.
 *
 * `status`는 `DRAFT | CONFIRMED`이며 **양방향 전이를 허용하고 확정은 잠금이 아니다**.
 * 주문 상태처럼 되돌리기를 금지하지 않는다 — 확정 뒤에도 사람이 빠지거나 바뀐다.
 */
@Injectable()
export class LineupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async create(input: CreateLineupInput): Promise<{ lineupId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.praiseId, 'praiseId');
    const note = this.normalizeNullableText(input.note);

    return this.prisma.$transaction(
      async (transaction) => {
        const praise = await transaction.praise.findFirst({
          where: { id: input.praiseId, deleted_at: null },
          select: { worship_team_id: true },
        });
        if (praise === null) throw new LineupNotFoundError('예배를 찾을 수 없습니다.');
        await this.requireLeader(input.actorUserId, praise.worship_team_id);

        const existing = await transaction.lineup.findFirst({
          where: { praise_id: input.praiseId, deleted_at: null },
          select: { id: true },
        });
        if (existing !== null) {
          throw new LineupConflictError('이 예배에는 이미 편성이 있습니다.');
        }

        const created = await transaction.lineup.create({
          data: {
            praise_id: input.praiseId,
            status: LineupStatus.DRAFT,
            note: note ?? null,
            created_by_id: input.actorUserId,
          },
          select: { id: true },
        });
        return { lineupId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(input: UpdateLineupInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.lineupId, 'lineupId');
    if (input.status !== undefined && !Object.values(LineupStatus).includes(input.status)) {
      throw new LineupInputError('지원하지 않는 편성 상태입니다.');
    }
    const note = this.normalizeNullableText(input.note);
    if (input.status === undefined && note === undefined) {
      throw new LineupInputError('수정할 필드가 없습니다.');
    }

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForLineup(transaction, input.actorUserId, input.lineupId);

        // 확정을 잠금으로 쓰지 않으므로 상태 전이에 방향 제한이 없다.
        await transaction.lineup.updateMany({
          where: { id: input.lineupId, deleted_at: null },
          data: {
            ...(input.status === undefined ? {} : { status: input.status }),
            ...(note === undefined ? {} : { note }),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async archive(input: { actorUserId: bigint; lineupId: bigint }, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.lineupId, 'lineupId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForLineup(transaction, input.actorUserId, input.lineupId);
        // 편성 보관은 배정을 건드리지 않는다. 복원하면 그대로 다시 보인다.
        await transaction.lineup.updateMany({
          where: { id: input.lineupId, deleted_at: null },
          data: { deleted_at: now },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** 편성이 속한 예배 ID. 컨트롤러가 응답을 예배 기준으로 다시 읽을 때 쓴다. */
  async praiseIdOf(lineupId: bigint): Promise<bigint> {
    const lineup = await this.prisma.lineup.findFirst({
      where: { id: lineupId, deleted_at: null },
      select: { praise_id: true },
    });
    if (lineup === null) throw new LineupNotFoundError('편성을 찾을 수 없습니다.');
    return lineup.praise_id;
  }

  private async requireLeaderForLineup(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    lineupId: bigint,
  ): Promise<void> {
    const lineup = await transaction.lineup.findFirst({
      where: { id: lineupId, deleted_at: null },
      select: { praise: { select: { worship_team_id: true } } },
    });
    if (lineup === null) throw new LineupNotFoundError('편성을 찾을 수 없습니다.');
    await this.requireLeader(actorUserId, lineup.praise.worship_team_id);
  }

  private async requireLeader(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (!allowed) throw new LineupForbiddenError('편성을 관리할 권한이 없습니다.');
  }

  private normalizeNullableText(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new LineupInputError('note는 문자열이어야 합니다.');
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new LineupInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
