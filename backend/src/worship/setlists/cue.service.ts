import { Injectable } from '@nestjs/common';
import { CueExitType, CueKind, MomentType, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';

import { isWorshipLeader } from '../teams/worship-leader';
import { assertReorderMatchesActiveSet, reassignDenseSortOrders } from './reorder-cues';
import {
  SetListForbiddenError,
  SetListInputError,
  SetListNotFoundError,
} from './setlist.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const DURATION_MIN = 1;
const DURATION_MAX = 36_000;
const KEY_MAX = 20;
const EXIT_NOTE_MAX = 200;

export interface AddTrackCueInput {
  actorUserId: bigint;
  setListId: bigint;
  songId: bigint;
  renditionId?: bigint | null;
  performanceKey?: string | null;
  durationSeconds?: number | null;
  note?: string | null;
}

export interface AddMomentCueInput {
  actorUserId: bigint;
  setListId: bigint;
  momentType: MomentType;
  content?: string | null;
  assignedUserId?: bigint | null;
  durationSeconds?: number | null;
  note?: string | null;
}

export interface SetCueExitInput {
  actorUserId: bigint;
  setListId: bigint;
  cueId: bigint;
  exitType: CueExitType;
  exitKey?: string | null;
  exitNote?: string | null;
}

export interface ReorderCuesInput {
  actorUserId: bigint;
  setListId: bigint;
  orderedIds: bigint[];
  expectedItemCount: number;
}

/**
 * `Cue`는 콘티의 한 칸이다. 곡(TRACK)과 멘트·기도·나눔·구역(MOMENT)이 같은 목록에 섞이므로
 * 정렬 기준은 `Cue.sort_order` 하나뿐이다(§4.2).
 *
 * kind에 따라 채워지는 필드가 갈리며 DB CHECK `chk_cues_kind_payload`가 최종 방어선이다.
 * 여기서는 그보다 먼저 걸러 오류 메시지를 사람이 읽을 수 있게 한다.
 */
@Injectable()
export class CueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async addTrack(input: AddTrackCueInput): Promise<{ cueId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');
    this.validateId(input.songId, 'songId');
    if (input.renditionId !== undefined && input.renditionId !== null) {
      this.validateId(input.renditionId, 'renditionId');
    }
    const performanceKey = this.normalizeNullable(input.performanceKey, KEY_MAX, 'performance_key');
    const durationSeconds = this.normalizeDuration(input.durationSeconds);

    return this.appendCue(input.actorUserId, input.setListId, (setListId, sortOrder) => ({
      set_list_id: setListId,
      sort_order: sortOrder,
      kind: CueKind.TRACK,
      song_id: input.songId,
      rendition_id: input.renditionId ?? null,
      performance_key: performanceKey ?? null,
      duration_seconds: durationSeconds ?? null,
      note: this.normalizeNullableText(input.note) ?? null,
    }));
  }

  async addMoment(input: AddMomentCueInput): Promise<{ cueId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');
    this.validateMomentType(input.momentType);
    if (input.assignedUserId !== undefined && input.assignedUserId !== null) {
      this.validateId(input.assignedUserId, 'assignedUserId');
    }
    const durationSeconds = this.normalizeDuration(input.durationSeconds);

    return this.appendCue(input.actorUserId, input.setListId, (setListId, sortOrder) => ({
      set_list_id: setListId,
      sort_order: sortOrder,
      kind: CueKind.MOMENT,
      moment_type: input.momentType,
      content: this.normalizeNullableText(input.content) ?? null,
      assigned_user_id: input.assignedUserId ?? null,
      duration_seconds: durationSeconds ?? null,
      note: this.normalizeNullableText(input.note) ?? null,
    }));
  }

  /** 다음 곡으로 넘기는 약속. 항상 "이 칸의 끝"에 붙으므로 별도 테이블을 만들지 않는다(§4.3). */
  async setExit(input: SetCueExitInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');
    this.validateId(input.cueId, 'cueId');
    if (!Object.values(CueExitType).includes(input.exitType)) {
      throw new SetListInputError('지원하지 않는 exit_type입니다.');
    }
    const exitKey = this.normalizeNullable(input.exitKey, KEY_MAX, 'exit_key');
    if (input.exitType === CueExitType.MODULATE && (exitKey ?? null) === null) {
      throw new SetListInputError('MODULATE는 전환할 키가 필요합니다.');
    }
    const exitNote = this.normalizeNullable(input.exitNote, EXIT_NOTE_MAX, 'exit_note');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForSetList(transaction, input.actorUserId, input.setListId);
        const cue = await transaction.cue.findFirst({
          where: { id: input.cueId, set_list_id: input.setListId, deleted_at: null },
          select: { id: true },
        });
        if (cue === null) throw new SetListNotFoundError('콘티 항목을 찾을 수 없습니다.');

        await transaction.cue.updateMany({
          where: { id: input.cueId, deleted_at: null },
          data: {
            exit_type: input.exitType,
            exit_key: exitKey ?? null,
            exit_note: exitNote ?? null,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async remove(
    input: { actorUserId: bigint; setListId: bigint; cueId: bigint },
    now: Date,
  ): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');
    this.validateId(input.cueId, 'cueId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForSetList(transaction, input.actorUserId, input.setListId);
        const updated = await transaction.cue.updateMany({
          where: { id: input.cueId, set_list_id: input.setListId, deleted_at: null },
          data: { deleted_at: now },
        });
        if (updated.count === 0) {
          throw new SetListNotFoundError('콘티 항목을 찾을 수 없습니다.');
        }
        // TrackStep은 Cue에 종속이라 함께 접는다. 남기면 고아 진행표가 된다.
        await transaction.trackStep.updateMany({
          where: { cue_id: input.cueId, deleted_at: null },
          data: { deleted_at: now },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * 순서 변경은 개별 PATCH가 아니라 이 배치만 쓴다.
   * 두 칸을 맞바꾸면 중간 상태에서 sort_order가 겹쳐 활성 유일 제약이 터지기 때문이다.
   */
  async reorder(input: ReorderCuesInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');
    for (const id of input.orderedIds) this.validateId(id, 'ordered_ids');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForSetList(transaction, input.actorUserId, input.setListId);

        const activeCues = await transaction.cue.findMany({
          where: { set_list_id: input.setListId, deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: { id: true, sort_order: true },
        });
        assertReorderMatchesActiveSet(activeCues, input.orderedIds, input.expectedItemCount);

        await reassignDenseSortOrders(input.orderedIds, activeCues, async (id, sortOrder) => {
          await transaction.cue.updateMany({
            where: { id, deleted_at: null },
            data: { sort_order: sortOrder },
          });
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async appendCue(
    actorUserId: bigint,
    setListId: bigint,
    build: (setListId: bigint, sortOrder: number) => Prisma.CueUncheckedCreateInput,
  ): Promise<{ cueId: bigint }> {
    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForSetList(transaction, actorUserId, setListId);

        const last = await transaction.cue.findFirst({
          where: { set_list_id: setListId, deleted_at: null },
          orderBy: { sort_order: 'desc' },
          select: { sort_order: true },
        });
        const created = await transaction.cue.create({
          data: build(setListId, (last?.sort_order ?? 0) + 1),
          select: { id: true },
        });
        return { cueId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async requireLeaderForSetList(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    setListId: bigint,
  ): Promise<void> {
    const setList = await transaction.setList.findFirst({
      where: { id: setListId, deleted_at: null },
      select: { worship_team_id: true },
    });
    if (setList === null) throw new SetListNotFoundError('콘티를 찾을 수 없습니다.');

    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId: setList.worship_team_id,
    });
    if (!allowed) throw new SetListForbiddenError('콘티를 편집할 권한이 없습니다.');
  }

  private normalizeDuration(value: number | null | undefined): number | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (!Number.isInteger(value) || value < DURATION_MIN || value > DURATION_MAX) {
      throw new SetListInputError(
        `duration_seconds는 ${DURATION_MIN}~${DURATION_MAX} 정수여야 합니다. 미정이면 비웁니다.`,
      );
    }
    return value;
  }

  private normalizeNullable(
    value: string | null | undefined,
    max: number,
    field: string,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new SetListInputError(`${field}는 문자열이어야 합니다.`);
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > max) throw new SetListInputError(`${field}는 ${max}자 이하여야 합니다.`);
    return trimmed;
  }

  private normalizeNullableText(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new SetListInputError('본문은 문자열이어야 합니다.');
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private validateMomentType(value: MomentType): void {
    if (!Object.values(MomentType).includes(value)) {
      throw new SetListInputError('지원하지 않는 moment_type입니다.');
    }
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new SetListInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
