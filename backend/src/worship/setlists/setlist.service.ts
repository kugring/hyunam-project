import { Injectable } from '@nestjs/common';
import { CueKind, Prisma, TeamType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  SetListConflictError,
  SetListForbiddenError,
  SetListInputError,
  SetListNotFoundError,
} from './setlist.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const TITLE_MAX = 200;

export interface CreateSetListInput {
  actorUserId: bigint;
  worshipTeamId: bigint;
  /** 비우면 재사용 템플릿이 된다. */
  praiseId?: bigint | null;
  title: string;
  note?: string | null;
}

export interface UpdateSetListInput {
  actorUserId: bigint;
  setListId: bigint;
  title?: string;
  note?: string | null;
}

export interface CopySetListInput {
  actorUserId: bigint;
  /** 복사 원본. 템플릿이든 지난 예배 콘티든 상관없다. */
  sourceSetListId: bigint;
  /** 붙일 예배. 비우면 새 템플릿으로 복사한다. */
  praiseId?: bigint | null;
  title?: string;
}

/**
 * `SetList`는 콘티다. `praise_id`가 `NULL`이면 팀이 보관하는 재사용 템플릿이고,
 * 값이 있으면 그 예배의 콘티다. 활성 유일 제약 하나가
 * "템플릿 여러 개 / 예배당 콘티 1개"를 그대로 표현한다(D-7·D-8).
 */
@Injectable()
export class SetListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async create(input: CreateSetListInput): Promise<{ setListId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.worshipTeamId, 'worshipTeamId');
    if (input.praiseId !== undefined && input.praiseId !== null) {
      this.validateId(input.praiseId, 'praiseId');
    }
    const title = this.normalizeText(input.title, TITLE_MAX, 'title');
    const note = this.normalizeNullableText(input.note);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeader(input.actorUserId, input.worshipTeamId);
        await this.requireActiveTeam(transaction, input.worshipTeamId);
        const praiseId = input.praiseId ?? null;
        if (praiseId !== null) {
          await this.requirePraiseWithoutSetList(transaction, input.worshipTeamId, praiseId);
        }

        const created = await transaction.setList.create({
          data: {
            praise_id: praiseId,
            worship_team_id: input.worshipTeamId,
            title,
            note: note ?? null,
            created_by_id: input.actorUserId,
          },
          select: { id: true },
        });
        return { setListId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(input: UpdateSetListInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');
    const title =
      input.title === undefined ? undefined : this.normalizeText(input.title, TITLE_MAX, 'title');
    const note = this.normalizeNullableText(input.note);
    if (title === undefined && note === undefined) {
      throw new SetListInputError('수정할 필드가 없습니다.');
    }

    await this.prisma.$transaction(
      async (transaction) => {
        const setList = await this.requireActiveSetList(transaction, input.setListId);
        await this.requireLeader(input.actorUserId, setList.worship_team_id);

        await transaction.setList.updateMany({
          where: { id: input.setListId, deleted_at: null },
          data: {
            ...(title === undefined ? {} : { title }),
            ...(note === undefined ? {} : { note }),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * 템플릿·과거 콘티 가져오기. **참조가 아니라 깊은 복사다**(D-7).
   * 원본을 나중에 고쳐도 이미 가져간 콘티는 바뀌지 않아야 하기 때문이다.
   *
   * `Cue`와 그 아래 `TrackStep`까지 함께 복사한다. Cue만 복사하면 진행표가 사라져
   * "지난주 그대로"가 성립하지 않는다.
   */
  async copyFrom(input: CopySetListInput): Promise<{ setListId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.sourceSetListId, 'sourceSetListId');
    if (input.praiseId !== undefined && input.praiseId !== null) {
      this.validateId(input.praiseId, 'praiseId');
    }
    const overrideTitle =
      input.title === undefined ? undefined : this.normalizeText(input.title, TITLE_MAX, 'title');

    return this.prisma.$transaction(
      async (transaction) => {
        const source = await transaction.setList.findFirst({
          where: { id: input.sourceSetListId, deleted_at: null },
          select: { worship_team_id: true, title: true, note: true },
        });
        if (source === null) throw new SetListNotFoundError('복사할 콘티를 찾을 수 없습니다.');

        await this.requireLeader(input.actorUserId, source.worship_team_id);
        const praiseId = input.praiseId ?? null;
        if (praiseId !== null) {
          await this.requirePraiseWithoutSetList(transaction, source.worship_team_id, praiseId);
        }

        const created = await transaction.setList.create({
          data: {
            praise_id: praiseId,
            worship_team_id: source.worship_team_id,
            title: overrideTitle ?? source.title,
            note: source.note,
            created_by_id: input.actorUserId,
          },
          select: { id: true },
        });

        const cues = await transaction.cue.findMany({
          where: { set_list_id: input.sourceSetListId, deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            sort_order: true,
            kind: true,
            song_id: true,
            rendition_id: true,
            performance_key: true,
            moment_type: true,
            content: true,
            assigned_user_id: true,
            exit_type: true,
            exit_key: true,
            exit_note: true,
            duration_seconds: true,
            note: true,
          },
        });

        for (const cue of cues) {
          const { id: sourceCueId, ...fields } = cue;
          const copiedCue = await transaction.cue.create({
            data: { ...fields, set_list_id: created.id },
            select: { id: true },
          });

          if (cue.kind !== CueKind.TRACK) continue;
          const steps = await transaction.trackStep.findMany({
            where: { cue_id: sourceCueId, deleted_at: null },
            orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
            select: {
              sort_order: true,
              part_id: true,
              label: true,
              repeat_count: true,
              note: true,
            },
          });
          for (const step of steps) {
            await transaction.trackStep.create({
              data: { ...step, cue_id: copiedCue.id },
              select: { id: true },
            });
          }
        }

        return { setListId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async archive(input: { actorUserId: bigint; setListId: bigint }, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');

    await this.prisma.$transaction(
      async (transaction) => {
        const setList = await this.requireActiveSetList(transaction, input.setListId);
        await this.requireLeader(input.actorUserId, setList.worship_team_id);

        // 콘티 보관은 Cue를 건드리지 않는다. 복원하면 개별 보관하지 않은 Cue가 그대로 보인다.
        await transaction.setList.updateMany({
          where: { id: input.setListId, deleted_at: null },
          data: { deleted_at: now },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async requirePraiseWithoutSetList(
    transaction: Prisma.TransactionClient,
    worshipTeamId: bigint,
    praiseId: bigint,
  ): Promise<void> {
    const praise = await transaction.praise.findFirst({
      where: { id: praiseId, worship_team_id: worshipTeamId, deleted_at: null },
      select: { id: true },
    });
    if (praise === null) throw new SetListNotFoundError('예배를 찾을 수 없습니다.');

    const existing = await transaction.setList.findFirst({
      where: { praise_id: praiseId, deleted_at: null },
      select: { id: true },
    });
    if (existing !== null) {
      throw new SetListConflictError('이 예배에는 이미 콘티가 있습니다.');
    }
  }

  private async requireLeader(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (!allowed) throw new SetListForbiddenError('콘티를 편집할 권한이 없습니다.');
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
    if (team === null) throw new SetListNotFoundError('찬양팀을 찾을 수 없습니다.');
  }

  private async requireActiveSetList(
    transaction: Prisma.TransactionClient,
    setListId: bigint,
  ): Promise<{ worship_team_id: bigint }> {
    const setList = await transaction.setList.findFirst({
      where: { id: setListId, deleted_at: null },
      select: { worship_team_id: true },
    });
    if (setList === null) throw new SetListNotFoundError('콘티를 찾을 수 없습니다.');
    return setList;
  }

  private normalizeText(value: unknown, max: number, field: string): string {
    if (typeof value !== 'string') throw new SetListInputError(`${field}는 문자열이어야 합니다.`);
    const trimmed = value.trim();
    if (trimmed.length === 0 || trimmed.length > max) {
      throw new SetListInputError(`${field}는 1~${max}자여야 합니다.`);
    }
    return trimmed;
  }

  private normalizeNullableText(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new SetListInputError('note는 문자열이어야 합니다.');
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new SetListInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
