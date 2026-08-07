import { Injectable } from '@nestjs/common';
import { PermissionScopeType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeNullableText,
  normalizeRequiredText,
  requireActiveScoreFile,
  requireOrganizationManageGrant,
  validateDurationSeconds,
  validateSortOrder,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';
import { requireChoirSetlist } from './choir-setlist.service';
import {
  assertReorderMatchesActiveSet,
  reassignDenseSortOrders,
} from './reorder-setlist-items';

const MAX_TITLE_LENGTH = 200;

export interface AddChoirSetlistPieceInput {
  actorUserId: bigint;
  choirSetlistId: bigint;
  title: string;
  sortOrder: number;
  durationSeconds?: number | null;
  scoreFileId?: bigint | null;
  note?: string | null;
}

export interface UpdateChoirSetlistPieceInput {
  actorUserId: bigint;
  choirSetlistPieceId: bigint;
  title?: string;
  sortOrder?: number;
  durationSeconds?: number | null;
  scoreFileId?: bigint | null;
  note?: string | null;
}

export interface ChoirSetlistPieceIdentityInput {
  actorUserId: bigint;
  choirSetlistPieceId: bigint;
}

export interface ReorderChoirSetlistPiecesInput {
  actorUserId: bigint;
  choirSetlistId: bigint;
  orderedIds: readonly bigint[];
  expectedItemCount: number;
}

export interface ChoirSetlistPieceRecord {
  id: bigint;
  choirSetlistId: bigint;
  title: string;
  sortOrder: number;
  durationSeconds: number | null;
  scoreFileId: bigint | null;
  note: string | null;
  deletedAt: Date | null;
}

interface StoredChoirSetlistPiece {
  id: bigint;
  choir_setlist_id: bigint;
  title: string;
  sort_order: number;
  duration_seconds: number | null;
  score_file_id: bigint | null;
  note: string | null;
  deleted_at: Date | null;
}

const PIECE_SELECTION = {
  id: true,
  choir_setlist_id: true,
  title: true,
  sort_order: true,
  duration_seconds: true,
  score_file_id: true,
  note: true,
  deleted_at: true,
} as const;

/**
 * 성가대 곡목 lifecycle.
 * Praise 콘티 곡과 달리 Song을 참조하지 않고 곡목이 제목을 직접 가지며,
 * 데이터모델 §3.12에 활성 유일 서술이 없어 `sort_order` 중복을 막지 않는다.
 */
@Injectable()
export class ChoirSetlistPieceService {
  constructor(private readonly prisma: PrismaService) {}

  async add(input: AddChoirSetlistPieceInput): Promise<ChoirSetlistPieceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistId, 'choirSetlistId');
    const title = normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const sortOrder = validateSortOrder(input.sortOrder);
    const durationSeconds = validateDurationSeconds(input.durationSeconds ?? null);
    const note = normalizeNullableText(input.note ?? null, 'note');
    const scoreFileId = input.scoreFileId ?? null;

    return this.prisma.$transaction(async (transaction) => {
      // 보관된 콘티에는 곡목을 추가할 수 없다.
      const setlist = await requireChoirSetlist(transaction, input.choirSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      await requireActiveScoreFile(transaction, scoreFileId);
      const created = await transaction.choirSetlistPiece.create({
        data: {
          choir_setlist_id: setlist.id,
          title,
          sort_order: sortOrder,
          duration_seconds: durationSeconds,
          score_file_id: scoreFileId,
          note,
        },
        select: PIECE_SELECTION,
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateChoirSetlistPieceInput): Promise<ChoirSetlistPieceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistPieceId, 'choirSetlistPieceId');
    const title =
      input.title === undefined
        ? undefined
        : normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const sortOrder =
      input.sortOrder === undefined ? undefined : validateSortOrder(input.sortOrder);
    const durationSeconds =
      input.durationSeconds === undefined
        ? undefined
        : validateDurationSeconds(input.durationSeconds);
    const note = input.note === undefined ? undefined : normalizeNullableText(input.note, 'note');
    if (
      title === undefined &&
      sortOrder === undefined &&
      durationSeconds === undefined &&
      note === undefined &&
      input.scoreFileId === undefined
    ) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const piece = await this.requirePiece(transaction, input.choirSetlistPieceId, true);
      const setlist = await requireChoirSetlist(transaction, piece.choir_setlist_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      if (input.scoreFileId !== undefined) {
        await requireActiveScoreFile(transaction, input.scoreFileId);
      }
      const updated = await transaction.choirSetlistPiece.update({
        where: { id: piece.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(sortOrder === undefined ? {} : { sort_order: sortOrder }),
          ...(durationSeconds === undefined ? {} : { duration_seconds: durationSeconds }),
          ...(note === undefined ? {} : { note }),
          ...(input.scoreFileId === undefined ? {} : { score_file_id: input.scoreFileId }),
        },
        select: PIECE_SELECTION,
      });
      return this.toRecord(updated);
    });
  }

  async reorder(input: ReorderChoirSetlistPiecesInput): Promise<void> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistId, 'choirSetlistId');
    for (const id of input.orderedIds) {
      validateWorshipId(id, 'orderedIds');
    }

    await this.prisma.$transaction(async (transaction) => {
      const setlist = await requireChoirSetlist(transaction, input.choirSetlistId, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      const activePieces = await transaction.choirSetlistPiece.findMany({
        where: { choir_setlist_id: setlist.id, deleted_at: null },
        select: { id: true, sort_order: true },
      });
      assertReorderMatchesActiveSet(activePieces, input.orderedIds, input.expectedItemCount);
      await reassignDenseSortOrders(input.orderedIds, activePieces, async (id, sortOrder) => {
        await transaction.choirSetlistPiece.update({
          where: { id },
          data: { sort_order: sortOrder },
        });
      });
    });
  }

  async archive(
    input: ChoirSetlistPieceIdentityInput,
    now = new Date(),
  ): Promise<ChoirSetlistPieceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistPieceId, 'choirSetlistPieceId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const piece = await this.requirePiece(transaction, input.choirSetlistPieceId, true);
      const setlist = await requireChoirSetlist(transaction, piece.choir_setlist_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      const archived = await transaction.choirSetlistPiece.updateMany({
        where: { id: piece.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('곡목이 이미 보관됐습니다.');
      }
      return { ...this.toRecord(piece), deletedAt: now };
    });
  }

  async restore(input: ChoirSetlistPieceIdentityInput): Promise<ChoirSetlistPieceRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.choirSetlistPieceId, 'choirSetlistPieceId');

    return this.prisma.$transaction(async (transaction) => {
      const piece = await this.requirePiece(transaction, input.choirSetlistPieceId, false);
      const setlist = await requireChoirSetlist(transaction, piece.choir_setlist_id, true);
      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        PermissionScopeType.CHOIR,
        setlist.choir_id,
      );
      // Praise와 달리 활성 유일 제약이 없어 복원이 sort_order 때문에 실패하지 않는다.
      const restored = await transaction.choirSetlistPiece.updateMany({
        where: { id: piece.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new WorshipConflictError('곡목이 이미 활성입니다.');
      }
      return { ...this.toRecord(piece), deletedAt: null };
    });
  }

  private async requirePiece(
    transaction: Prisma.TransactionClient,
    pieceId: bigint,
    active: boolean,
  ): Promise<StoredChoirSetlistPiece> {
    const piece = await transaction.choirSetlistPiece.findFirst({
      where: { id: pieceId, deleted_at: active ? null : { not: null } },
      select: PIECE_SELECTION,
    });
    if (piece === null) {
      throw new WorshipNotFoundError(
        active ? '활성 곡목을 찾을 수 없습니다.' : '보관된 곡목을 찾을 수 없습니다.',
      );
    }
    return piece;
  }

  private toRecord(piece: StoredChoirSetlistPiece): ChoirSetlistPieceRecord {
    return {
      id: piece.id,
      choirSetlistId: piece.choir_setlist_id,
      title: piece.title,
      sortOrder: piece.sort_order,
      durationSeconds: piece.duration_seconds,
      scoreFileId: piece.score_file_id,
      note: piece.note,
      deletedAt: piece.deleted_at,
    };
  }
}
