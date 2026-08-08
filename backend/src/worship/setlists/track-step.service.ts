import { Injectable } from '@nestjs/common';
import { CueKind, Prisma } from '@prisma/client';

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
const LABEL_MAX = 60;
const NOTE_MAX = 200;
const REPEAT_MIN = 1;
const REPEAT_MAX = 99;

export interface AddTrackStepInput {
  actorUserId: bigint;
  cueId: bigint;
  partId?: bigint | null;
  label?: string | null;
  repeatCount?: number;
  note?: string | null;
}

export interface UpdateTrackStepInput {
  actorUserId: bigint;
  cueId: bigint;
  trackStepId: bigint;
  partId?: bigint | null;
  label?: string | null;
  repeatCount?: number;
  note?: string | null;
}

export interface ReorderTrackStepsInput {
  actorUserId: bigint;
  cueId: bigint;
  orderedIds: bigint[];
  expectedItemCount: number;
}

/**
 * `TrackStep`은 곡 진행표의 한 줄이다. 인트로 ×1, A ×1, B ×2 같은 반복 규칙을 담는다.
 *
 * `kind=MOMENT`인 Cue에는 만들지 않는다. 멘트에는 진행표가 없다.
 * 재배열은 `Cue`와 같은 2단계 임시구간 알고리즘을 쓴다.
 */
@Injectable()
export class TrackStepService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async add(input: AddTrackStepInput): Promise<{ trackStepId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.cueId, 'cueId');
    const shape = this.normalizeShape(input);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForTrackCue(transaction, input.actorUserId, input.cueId);

        const last = await transaction.trackStep.findFirst({
          where: { cue_id: input.cueId, deleted_at: null },
          orderBy: { sort_order: 'desc' },
          select: { sort_order: true },
        });
        const created = await transaction.trackStep.create({
          data: {
            cue_id: input.cueId,
            sort_order: (last?.sort_order ?? 0) + 1,
            part_id: shape.partId,
            label: shape.label,
            repeat_count: shape.repeatCount,
            note: shape.note,
          },
          select: { id: true },
        });
        return { trackStepId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(input: UpdateTrackStepInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.cueId, 'cueId');
    this.validateId(input.trackStepId, 'trackStepId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForTrackCue(transaction, input.actorUserId, input.cueId);

        const current = await transaction.trackStep.findFirst({
          where: { id: input.trackStepId, cue_id: input.cueId, deleted_at: null },
          select: { part_id: true, label: true },
        });
        if (current === null) throw new SetListNotFoundError('진행표 줄을 찾을 수 없습니다.');

        // 부분 수정이라 최종 상태 기준으로 "Part 또는 label 하나는 있어야 한다"를 본다.
        const nextPartId = input.partId === undefined ? current.part_id : (input.partId ?? null);
        const nextLabel =
          input.label === undefined ? current.label : this.normalizeLabel(input.label);
        if (nextPartId === null && nextLabel === null) {
          throw new SetListInputError('Part를 고르거나 이름을 직접 적어야 합니다.');
        }
        const repeatCount =
          input.repeatCount === undefined ? undefined : this.normalizeRepeat(input.repeatCount);
        const note = input.note === undefined ? undefined : this.normalizeNote(input.note);

        await transaction.trackStep.updateMany({
          where: { id: input.trackStepId, deleted_at: null },
          data: {
            ...(input.partId === undefined ? {} : { part_id: nextPartId }),
            ...(input.label === undefined ? {} : { label: nextLabel }),
            ...(repeatCount === undefined ? {} : { repeat_count: repeatCount }),
            ...(note === undefined ? {} : { note }),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async remove(
    input: { actorUserId: bigint; cueId: bigint; trackStepId: bigint },
    now: Date,
  ): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.cueId, 'cueId');
    this.validateId(input.trackStepId, 'trackStepId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForTrackCue(transaction, input.actorUserId, input.cueId);
        const updated = await transaction.trackStep.updateMany({
          where: { id: input.trackStepId, cue_id: input.cueId, deleted_at: null },
          data: { deleted_at: now },
        });
        if (updated.count === 0) {
          throw new SetListNotFoundError('진행표 줄을 찾을 수 없습니다.');
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async reorder(input: ReorderTrackStepsInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.cueId, 'cueId');
    for (const id of input.orderedIds) this.validateId(id, 'ordered_ids');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireLeaderForTrackCue(transaction, input.actorUserId, input.cueId);

        const activeSteps = await transaction.trackStep.findMany({
          where: { cue_id: input.cueId, deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: { id: true, sort_order: true },
        });
        assertReorderMatchesActiveSet(activeSteps, input.orderedIds, input.expectedItemCount);

        await reassignDenseSortOrders(input.orderedIds, activeSteps, async (id, sortOrder) => {
          await transaction.trackStep.updateMany({
            where: { id, deleted_at: null },
            data: { sort_order: sortOrder },
          });
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async requireLeaderForTrackCue(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    cueId: bigint,
  ): Promise<void> {
    const cue = await transaction.cue.findFirst({
      where: { id: cueId, deleted_at: null },
      select: { kind: true, setList: { select: { worship_team_id: true } } },
    });
    if (cue === null) throw new SetListNotFoundError('콘티 항목을 찾을 수 없습니다.');
    if (cue.kind !== CueKind.TRACK) {
      throw new SetListInputError('곡이 아닌 항목에는 진행표를 만들 수 없습니다.');
    }

    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId: cue.setList.worship_team_id,
    });
    if (!allowed) throw new SetListForbiddenError('콘티를 편집할 권한이 없습니다.');
  }

  private normalizeShape(input: AddTrackStepInput): {
    partId: bigint | null;
    label: string | null;
    repeatCount: number;
    note: string | null;
  } {
    const partId = input.partId ?? null;
    if (partId !== null) this.validateId(partId, 'partId');
    const label = this.normalizeLabel(input.label);
    if (partId === null && label === null) {
      throw new SetListInputError('Part를 고르거나 이름을 직접 적어야 합니다.');
    }
    return {
      partId,
      label,
      repeatCount: input.repeatCount === undefined ? 1 : this.normalizeRepeat(input.repeatCount),
      note: this.normalizeNote(input.note),
    };
  }

  private normalizeLabel(value: string | null | undefined): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') throw new SetListInputError('label은 문자열이어야 합니다.');
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > LABEL_MAX) {
      throw new SetListInputError(`label은 ${LABEL_MAX}자 이하여야 합니다.`);
    }
    return trimmed;
  }

  private normalizeNote(value: string | null | undefined): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') throw new SetListInputError('note는 문자열이어야 합니다.');
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > NOTE_MAX) {
      throw new SetListInputError(`note는 ${NOTE_MAX}자 이하여야 합니다.`);
    }
    return trimmed;
  }

  private normalizeRepeat(value: number): number {
    if (!Number.isInteger(value) || value < REPEAT_MIN || value > REPEAT_MAX) {
      throw new SetListInputError(`반복 횟수는 ${REPEAT_MIN}~${REPEAT_MAX} 정수여야 합니다.`);
    }
    return value;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new SetListInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
