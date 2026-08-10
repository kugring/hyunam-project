import { Injectable } from '@nestjs/common';
import { Prisma, TeamType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  PraiseForbiddenError,
  PraiseInputError,
  PraiseNotFoundError,
} from './praise.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const TITLE_MAX = 200;
const THEME_MAX = 200;
const SCRIPTURE_MAX = 150;

/** 주제·말씀을 넣을 수 있는 직책 하한. 목사·부목사 이상이다. */
export const PRAISE_WORD_POSITION_LEVEL = 90;

export interface CreatePraiseInput {
  actorUserId: bigint;
  worshipTeamId: bigint;
  title: string;
  scheduledAt: Date;
}

export interface UpdatePraiseInput {
  actorUserId: bigint;
  praiseId: bigint;
  title?: string;
  scheduledAt?: Date;
}

export interface SetPraiseWordInput {
  actorUserId: bigint;
  praiseId: bigint;
  theme?: string | null;
  scriptureReference?: string | null;
  sermonNote?: string | null;
}

export interface PraiseIdentityInput {
  actorUserId: bigint;
  praiseId: bigint;
}

/**
 * `Praise`는 예배 1회다(D-5). 찬양팀 조직이 아니라 특정 날짜·시각의 예배이며
 * 주제·말씀·나눔을 소유한다. 구 `ServiceOccurrence`를 대체한다.
 *
 * 쓰기 권한이 두 갈래다.
 * - 날짜·시각·생성·보관: 인도자(또는 ORG_MANAGE)
 * - 주제·말씀: 인도자 **또는 직책 레벨 90+**. 목사님이 먼저 올리고 인도자가 고치는
 *   흐름을 양쪽 다 허용해야 하기 때문이다(정책 §9.8).
 */
@Injectable()
export class PraiseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async create(input: CreatePraiseInput): Promise<{ praiseId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.worshipTeamId, 'worshipTeamId');
    const title = this.normalizeText(input.title, TITLE_MAX, 'title');
    const scheduledAt = this.normalizeDate(input.scheduledAt);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeader(input.actorUserId, input.worshipTeamId);
        await this.requireActiveTeam(transaction, input.worshipTeamId);

        const created = await transaction.praise.create({
          data: {
            worship_team_id: input.worshipTeamId,
            title,
            scheduled_at: scheduledAt,
            created_by_id: input.actorUserId,
          },
          select: { id: true },
        });
        return { praiseId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(input: UpdatePraiseInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.praiseId, 'praiseId');
    const title =
      input.title === undefined ? undefined : this.normalizeText(input.title, TITLE_MAX, 'title');
    const scheduledAt =
      input.scheduledAt === undefined ? undefined : this.normalizeDate(input.scheduledAt);
    if (title === undefined && scheduledAt === undefined) {
      throw new PraiseInputError('수정할 필드가 없습니다.');
    }

    await this.prisma.$transaction(
      async (transaction) => {
        const praise = await this.requireActivePraise(transaction, input.praiseId);
        await this.requireLeader(input.actorUserId, praise.worship_team_id);

        await transaction.praise.updateMany({
          where: { id: input.praiseId, deleted_at: null },
          data: {
            ...(title === undefined ? {} : { title }),
            ...(scheduledAt === undefined ? {} : { scheduled_at: scheduledAt }),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * 주제·말씀 입력. 목사님과 인도자 둘 다 쓸 수 있고 마지막 수정자로 덮어쓴다.
   * 누가 언제 넣었는지는 `word_set_by_user_id`·`word_set_at`이 남긴다.
   */
  async setWord(input: SetPraiseWordInput, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.praiseId, 'praiseId');
    const theme = this.normalizeNullable(input.theme, THEME_MAX, 'theme');
    const scripture = this.normalizeNullable(
      input.scriptureReference,
      SCRIPTURE_MAX,
      'scripture_reference',
    );
    const sermonNote = this.normalizeNullableText(input.sermonNote, 'sermon_note');
    if (theme === undefined && scripture === undefined && sermonNote === undefined) {
      throw new PraiseInputError('수정할 필드가 없습니다.');
    }

    await this.prisma.$transaction(
      async (transaction) => {
        const praise = await this.requireActivePraise(transaction, input.praiseId);
        await this.requireWordWriter(input.actorUserId, praise.worship_team_id);

        await transaction.praise.updateMany({
          where: { id: input.praiseId, deleted_at: null },
          data: {
            ...(theme === undefined ? {} : { theme }),
            ...(scripture === undefined ? {} : { scripture_reference: scripture }),
            ...(sermonNote === undefined ? {} : { sermon_note: sermonNote }),
            word_set_by_user_id: input.actorUserId,
            word_set_at: now,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async archive(input: PraiseIdentityInput, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.praiseId, 'praiseId');

    await this.prisma.$transaction(
      async (transaction) => {
        const praise = await this.requireActivePraise(transaction, input.praiseId);
        await this.requireLeader(input.actorUserId, praise.worship_team_id);

        await transaction.praise.updateMany({
          where: { id: input.praiseId, deleted_at: null },
          data: { deleted_at: now },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async restore(input: PraiseIdentityInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.praiseId, 'praiseId');

    await this.prisma.$transaction(
      async (transaction) => {
        const praise = await transaction.praise.findFirst({
          where: { id: input.praiseId, deleted_at: { not: null } },
          select: { worship_team_id: true },
        });
        if (praise === null) {
          throw new PraiseNotFoundError('복원할 예배를 찾을 수 없습니다.');
        }
        await this.requireLeader(input.actorUserId, praise.worship_team_id);
        await this.requireActiveTeam(transaction, praise.worship_team_id);

        await transaction.praise.updateMany({
          where: { id: input.praiseId, deleted_at: { not: null } },
          data: { deleted_at: null },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async requireLeader(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (!allowed) {
      throw new PraiseForbiddenError('예배를 관리할 권한이 없습니다.');
    }
  }

  private async requireWordWriter(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const leader = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (leader) return;

    const position = await this.positionLevelService.currentPosition(actorUserId);
    if (position !== null && position.authorityLevel >= PRAISE_WORD_POSITION_LEVEL) return;

    throw new PraiseForbiddenError('주제·말씀을 입력할 권한이 없습니다.');
  }

  private async requireActiveTeam(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
  ): Promise<void> {
    const team = await transaction.worshipTeam.findFirst({
      where: {
        id: worshipTeamId,
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.WORSHIP },
      },
      select: { id: true },
    });
    if (team === null) {
      throw new PraiseNotFoundError('찬양팀을 찾을 수 없습니다.');
    }
  }

  private async requireActivePraise(
    transaction: Prisma.TransactionClient,
    praiseId: bigint,
  ): Promise<{ worship_team_id: bigint }> {
    const praise = await transaction.praise.findFirst({
      where: { id: praiseId, deleted_at: null },
      select: { worship_team_id: true },
    });
    if (praise === null) {
      throw new PraiseNotFoundError('예배를 찾을 수 없습니다.');
    }
    return praise;
  }

  private normalizeText(value: unknown, max: number, field: string): string {
    if (typeof value !== 'string') {
      throw new PraiseInputError(`${field}는 문자열이어야 합니다.`);
    }
    const trimmed = value.trim();
    if (trimmed.length === 0 || trimmed.length > max) {
      throw new PraiseInputError(`${field}는 1~${max}자여야 합니다.`);
    }
    return trimmed;
  }

  private normalizeNullable(
    value: string | null | undefined,
    max: number,
    field: string,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') {
      throw new PraiseInputError(`${field}는 문자열이어야 합니다.`);
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > max) {
      throw new PraiseInputError(`${field}는 ${max}자 이하여야 합니다.`);
    }
    return trimmed;
  }

  private normalizeNullableText(
    value: string | null | undefined,
    field: string,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') {
      throw new PraiseInputError(`${field}는 문자열이어야 합니다.`);
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private normalizeDate(value: Date): Date {
    if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
      throw new PraiseInputError('scheduled_at이 올바른 시각이 아닙니다.');
    }
    return value;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PraiseInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
