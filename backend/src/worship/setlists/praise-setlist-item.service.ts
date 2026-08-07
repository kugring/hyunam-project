import { Injectable } from '@nestjs/common';
import { PermissionScopeType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  isUniqueViolation,
  normalizeNullableText,
  requireActiveScoreFile,
  requireActiveSong,
  requireOrganizationManageGrant,
  validateDurationSeconds,
  validateSortOrder,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';
import { requirePraiseSetlist } from './praise-setlist.service';
import {
  assertReorderMatchesActiveSet,
  reassignDenseSortOrders,
} from './reorder-setlist-items';

const MAX_PERFORMANCE_KEY_LENGTH = 20;
const MAX_TEMPO_NOTE_LENGTH = 100;
const MAX_REPEAT_NOTE_LENGTH = 200;

export interface AddPraiseSetlistItemInput {
  actorUserId: bigint;
  praiseSetlistId: bigint;
  songId: bigint;
  sortOrder: number;
  performanceKey?: string | null;
  tempoNote?: string | null;
  repeatNote?: string | null;
  durationSeconds?: number | null;
  sourceScoreFileId?: bigint | null;
}

export interface UpdatePraiseSetlistItemInput {
  actorUserId: bigint;
  praiseSetlistItemId: bigint;
  songId?: bigint;
  sortOrder?: number;
  performanceKey?: string | null;
  tempoNote?: string | null;
  repeatNote?: string | null;
  durationSeconds?: number | null;
  sourceScoreFileId?: bigint | null;
}

export interface PraiseSetlistItemIdentityInput {
  actorUserId: bigint;
  praiseSetlistItemId: bigint;
}

export interface ReorderPraiseSetlistItemsInput {
  actorUserId: bigint;
  praiseSetlistId: bigint;
  orderedIds: readonly bigint[];
  expectedItemCount: number;
}

export interface PraiseSetlistItemRecord {
  id: bigint;
  praiseSetlistId: bigint;
  songId: bigint;
  sortOrder: number;
  performanceKey: string | null;
  tempoNote: string | null;
  repeatNote: string | null;
  durationSeconds: number | null;
  sourceScoreFileId: bigint | null;
  deletedAt: Date | null;
}

interface StoredPraiseSetlistItem {
  id: bigint;
  praise_setlist_id: bigint;
  song_id: bigint;
  sort_order: number;
  performance_key: string | null;
  tempo_note: string | null;
  repeat_note: string | null;
  duration_seconds: number | null;
  source_score_file_id: bigint | null;
  deleted_at: Date | null;
}

const ITEM_SELECTION = {
  id: true,
  praise_setlist_id: true,
  song_id: true,
  sort_order: true,
  performance_key: true,
  tempo_note: true,
  repeat_note: true,
  duration_seconds: true,
  source_score_file_id: true,
  deleted_at: true,
} as const;

/** 콘티 곡 lifecycle. 활성 (콘티, sort_order) 유일은 migration 제약이 강제한다. */
@Injectable()
export class PraiseSetlistItemService {
  constructor(private readonly prisma: PrismaService) {}

  async add(input: AddPraiseSetlistItemInput): Promise<PraiseSetlistItemRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistId, 'praiseSetlistId');
    const sortOrder = validateSortOrder(input.sortOrder);
    const notes = this.normalizeNotes(input);
    const durationSeconds = validateDurationSeconds(input.durationSeconds ?? null);
    const sourceScoreFileId = input.sourceScoreFileId ?? null;

    return this.prisma.$transaction(async (transaction) => {
      // 보관된 콘티에는 곡을 추가할 수 없다.
      const setlist = await requirePraiseSetlist(transaction, input.praiseSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      await requireActiveSong(transaction, input.songId);
      await requireActiveScoreFile(transaction, sourceScoreFileId);
      const created = await this.withSortOrderConflict(() =>
        transaction.praiseSetlistItem.create({
          data: {
            praise_setlist_id: setlist.id,
            song_id: input.songId,
            sort_order: sortOrder,
            performance_key: notes.performanceKey,
            tempo_note: notes.tempoNote,
            repeat_note: notes.repeatNote,
            duration_seconds: durationSeconds,
            source_score_file_id: sourceScoreFileId,
          },
          select: ITEM_SELECTION,
        }),
      );
      return this.toRecord(created);
    });
  }

  async update(input: UpdatePraiseSetlistItemInput): Promise<PraiseSetlistItemRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistItemId, 'praiseSetlistItemId');
    const sortOrder =
      input.sortOrder === undefined ? undefined : validateSortOrder(input.sortOrder);
    const performanceKey =
      input.performanceKey === undefined
        ? undefined
        : normalizeNullableText(input.performanceKey, 'performanceKey', MAX_PERFORMANCE_KEY_LENGTH);
    const tempoNote =
      input.tempoNote === undefined
        ? undefined
        : normalizeNullableText(input.tempoNote, 'tempoNote', MAX_TEMPO_NOTE_LENGTH);
    const repeatNote =
      input.repeatNote === undefined
        ? undefined
        : normalizeNullableText(input.repeatNote, 'repeatNote', MAX_REPEAT_NOTE_LENGTH);
    const durationSeconds =
      input.durationSeconds === undefined
        ? undefined
        : validateDurationSeconds(input.durationSeconds);
    if (
      sortOrder === undefined &&
      performanceKey === undefined &&
      tempoNote === undefined &&
      repeatNote === undefined &&
      durationSeconds === undefined &&
      input.songId === undefined &&
      input.sourceScoreFileId === undefined
    ) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const item = await this.requireItem(transaction, input.praiseSetlistItemId, true);
      const setlist = await requirePraiseSetlist(transaction, item.praise_setlist_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      if (input.songId !== undefined) await requireActiveSong(transaction, input.songId);
      if (input.sourceScoreFileId !== undefined) {
        await requireActiveScoreFile(transaction, input.sourceScoreFileId);
      }
      const updated = await this.withSortOrderConflict(() =>
        transaction.praiseSetlistItem.update({
          where: { id: item.id },
          data: {
            ...(sortOrder === undefined ? {} : { sort_order: sortOrder }),
            ...(performanceKey === undefined ? {} : { performance_key: performanceKey }),
            ...(tempoNote === undefined ? {} : { tempo_note: tempoNote }),
            ...(repeatNote === undefined ? {} : { repeat_note: repeatNote }),
            ...(durationSeconds === undefined ? {} : { duration_seconds: durationSeconds }),
            ...(input.songId === undefined ? {} : { song_id: input.songId }),
            ...(input.sourceScoreFileId === undefined
              ? {}
              : { source_score_file_id: input.sourceScoreFileId }),
          },
          select: ITEM_SELECTION,
        }),
      );
      return this.toRecord(updated);
    });
  }

  async reorder(input: ReorderPraiseSetlistItemsInput): Promise<void> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistId, 'praiseSetlistId');
    for (const id of input.orderedIds) {
      validateWorshipId(id, 'orderedIds');
    }

    await this.prisma.$transaction(async (transaction) => {
      const setlist = await requirePraiseSetlist(transaction, input.praiseSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      const activeItems = await transaction.praiseSetlistItem.findMany({
        where: { praise_setlist_id: setlist.id, deleted_at: null },
        select: { id: true, sort_order: true },
      });
      assertReorderMatchesActiveSet(activeItems, input.orderedIds, input.expectedItemCount);
      await reassignDenseSortOrders(input.orderedIds, activeItems, async (id, sortOrder) => {
        await transaction.praiseSetlistItem.update({
          where: { id },
          data: { sort_order: sortOrder },
        });
      });
    });
  }

  async archive(
    input: PraiseSetlistItemIdentityInput,
    now = new Date(),
  ): Promise<PraiseSetlistItemRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistItemId, 'praiseSetlistItemId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const item = await this.requireItem(transaction, input.praiseSetlistItemId, true);
      const setlist = await requirePraiseSetlist(transaction, item.praise_setlist_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      const archived = await transaction.praiseSetlistItem.updateMany({
        where: { id: item.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('곡이 이미 보관됐습니다.');
      }
      return { ...this.toRecord(item), deletedAt: now };
    });
  }

  async restore(input: PraiseSetlistItemIdentityInput): Promise<PraiseSetlistItemRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.praiseSetlistItemId, 'praiseSetlistItemId');

    return this.prisma.$transaction(async (transaction) => {
      const item = await this.requireItem(transaction, input.praiseSetlistItemId, false);
      const setlist = await requirePraiseSetlist(transaction, item.praise_setlist_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.PRAISE,
        setlist.praise_id,
      );
      // 보관 사이에 같은 sort_order가 쓰였으면 복원이 유일 제약에 걸린다.
      const restored = await this.withSortOrderConflict(() =>
        transaction.praiseSetlistItem.updateMany({
          where: { id: item.id, deleted_at: { not: null } },
          data: { deleted_at: null },
        }),
      );
      if (restored.count !== 1) {
        throw new WorshipConflictError('곡이 이미 활성입니다.');
      }
      return { ...this.toRecord(item), deletedAt: null };
    });
  }

  private async requireItem(
    transaction: Prisma.TransactionClient,
    itemId: bigint,
    active: boolean,
  ): Promise<StoredPraiseSetlistItem> {
    const item = await transaction.praiseSetlistItem.findFirst({
      where: { id: itemId, deleted_at: active ? null : { not: null } },
      select: ITEM_SELECTION,
    });
    if (item === null) {
      throw new WorshipNotFoundError(
        active ? '활성 콘티 곡을 찾을 수 없습니다.' : '보관된 콘티 곡을 찾을 수 없습니다.',
      );
    }
    return item;
  }

  private async withSortOrderConflict<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new WorshipConflictError('같은 콘티에 이미 쓰인 sort_order입니다.');
      }
      throw error;
    }
  }

  private normalizeNotes(input: AddPraiseSetlistItemInput) {
    return {
      performanceKey: normalizeNullableText(
        input.performanceKey ?? null,
        'performanceKey',
        MAX_PERFORMANCE_KEY_LENGTH,
      ),
      tempoNote: normalizeNullableText(input.tempoNote ?? null, 'tempoNote', MAX_TEMPO_NOTE_LENGTH),
      repeatNote: normalizeNullableText(
        input.repeatNote ?? null,
        'repeatNote',
        MAX_REPEAT_NOTE_LENGTH,
      ),
    };
  }

  private toRecord(item: StoredPraiseSetlistItem): PraiseSetlistItemRecord {
    return {
      id: item.id,
      praiseSetlistId: item.praise_setlist_id,
      songId: item.song_id,
      sortOrder: item.sort_order,
      performanceKey: item.performance_key,
      tempoNote: item.tempo_note,
      repeatNote: item.repeat_note,
      durationSeconds: item.duration_seconds,
      sourceScoreFileId: item.source_score_file_id,
      deletedAt: item.deleted_at,
    };
  }
}
