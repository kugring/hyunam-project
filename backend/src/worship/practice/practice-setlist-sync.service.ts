import { Injectable } from '@nestjs/common';
import { PracticeVersionSource, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  isUniqueViolation,
  WorshipConflictError,
  WorshipNotFoundError,
  validateWorshipId,
} from '../shared';
import { computePracticeSourceFingerprint } from './practice-fingerprint';
import { requireOpenPracticeRoom, requirePracticeRoomManageGrant } from './practice-room-access';
import {
  loadChoirSetlistSource,
  loadPraiseSetlistSource,
  sourceEntryKey,
  type PracticeSetlistSource,
  type PracticeSourceEntry,
} from './practice-setlist-source';
import { PracticeInvariantError } from './practice.errors';

export type PracticeSetlistChangeType = 'ADDED' | 'REMOVED' | 'RESTORED' | 'CHANGED';

export interface PracticeSetlistChange {
  changeType: PracticeSetlistChangeType;
  /** ADDED는 아직 방에 곡이 없어 null이다. */
  practiceRoomItemId: bigint | null;
  praiseSetlistItemId: bigint | null;
  choirSetlistPieceId: bigint | null;
  title: string;
}

export interface PreviewSetlistChangesInput {
  actorUserId: bigint;
  practiceRoomId: bigint;
}

export interface ImportSetlistChangesInput {
  actorUserId: bigint;
  practiceRoomId: bigint;
  /** 미리보기에서 본 변경 수. 그 사이 원본이 또 바뀌면 충돌로 거절한다. */
  expectedChangeCount: number;
}

export interface ImportSetlistChangesResult {
  added: number;
  removed: number;
  restored: number;
  changed: number;
}

/** 방에 있는 곡 하나. 보관된 곡도 RESTORED 판정에 필요해 함께 읽는다. */
interface RoomItemRow {
  id: bigint;
  praise_setlist_item_id: bigint | null;
  choir_setlist_piece_id: bigint | null;
  deleted_at: Date | null;
  currentVersion: { id: bigint; version_number: number; source_fingerprint: string } | null;
}

/** `(곡, 버전 번호)` 유일 위반을 도메인 충돌로 옮긴다. 그 밖의 오류는 그대로 올린다. */
async function withVersionNumberConflict<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new WorshipConflictError('같은 곡에 이미 쓰인 버전 번호입니다.');
    }
    throw error;
  }
}

/**
 * 원본 콘티 변경 미리보기와 명시적 가져오기.
 *
 * 연습방은 생성 시점의 스냅샷이라 원본이 바뀌어도 자동으로 따라가지 않는다.
 * 무엇이 달라졌는지 먼저 보여주고, 사용자가 확인한 것만 반영한다.
 */
@Injectable()
export class PracticeSetlistSyncService {
  constructor(private readonly prisma: PrismaService) {}

  async preview(input: PreviewSetlistChangesInput): Promise<PracticeSetlistChange[]> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.practiceRoomId, 'practiceRoomId');

    return this.prisma.$transaction(async (transaction) => {
      await requirePracticeRoomManageGrant(transaction, input.actorUserId, input.practiceRoomId);
      const { source, items } = await this.loadBoth(transaction, input.practiceRoomId);
      return this.diff(source, items);
    });
  }

  async import(input: ImportSetlistChangesInput): Promise<ImportSetlistChangesResult> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.practiceRoomId, 'practiceRoomId');
    if (!Number.isInteger(input.expectedChangeCount) || input.expectedChangeCount < 0) {
      throw new PracticeInvariantError('expectedChangeCount는 0 이상 정수여야 합니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const owner = await requirePracticeRoomManageGrant(
        transaction,
        input.actorUserId,
        input.practiceRoomId,
      );
      requireOpenPracticeRoom(owner);

      const { source, items } = await this.loadBoth(transaction, input.practiceRoomId);
      const changes = this.diff(source, items);
      // 미리보기에서 본 것과 다르면 사용자가 확인하지 않은 변경을 반영하게 된다.
      if (changes.length !== input.expectedChangeCount) {
        throw new WorshipConflictError(
          '미리보기 이후 원본 콘티가 다시 바뀌었습니다. 변경을 다시 확인하세요.',
        );
      }

      const entryByKey = new Map(source.entries.map((entry) => [sourceEntryKey(entry), entry]));
      const itemByKey = new Map(
        items.map((item) => [sourceEntryKey(this.itemKeyParts(item)), item]),
      );
      const result: ImportSetlistChangesResult = { added: 0, removed: 0, restored: 0, changed: 0 };

      for (const change of changes) {
        const key = sourceEntryKey(change);
        switch (change.changeType) {
          case 'ADDED':
            await this.addItem(
              transaction,
              input.practiceRoomId,
              entryByKey.get(key) as PracticeSourceEntry,
              input.actorUserId,
            );
            result.added += 1;
            break;
          case 'REMOVED':
            await this.removeItem(transaction, itemByKey.get(key) as RoomItemRow);
            result.removed += 1;
            break;
          case 'RESTORED':
            await this.restoreItem(
              transaction,
              itemByKey.get(key) as RoomItemRow,
              entryByKey.get(key) as PracticeSourceEntry,
              input.actorUserId,
            );
            result.restored += 1;
            break;
          case 'CHANGED':
            await this.appendSyncVersion(
              transaction,
              itemByKey.get(key) as RoomItemRow,
              entryByKey.get(key) as PracticeSourceEntry,
              input.actorUserId,
            );
            result.changed += 1;
            break;
        }
      }

      return result;
    });
  }

  /** 원본 콘티와 방의 곡을 한 번에 읽는다. 두 목록의 짝을 맞춰 분류한다. */
  private async loadBoth(transaction: Prisma.TransactionClient, practiceRoomId: bigint) {
    const room = await transaction.practiceRoom.findFirst({
      where: { id: practiceRoomId, deleted_at: null },
      select: { praise_setlist_id: true, choir_setlist_id: true },
    });
    if (room === null) {
      throw new WorshipNotFoundError('활성 연습방을 찾을 수 없습니다.');
    }

    const source =
      room.praise_setlist_id === null
        ? await loadChoirSetlistSource(transaction, room.choir_setlist_id as bigint)
        : await loadPraiseSetlistSource(transaction, room.praise_setlist_id);

    // 보관된 곡도 읽어야 RESTORED를 판정할 수 있다.
    const items = await transaction.practiceRoomItem.findMany({
      where: { practice_room_id: practiceRoomId },
      select: {
        id: true,
        praise_setlist_item_id: true,
        choir_setlist_piece_id: true,
        deleted_at: true,
        currentVersion: {
          select: { id: true, version_number: true, source_fingerprint: true },
        },
      },
    });

    return { source, items };
  }

  private diff(source: PracticeSetlistSource, items: RoomItemRow[]): PracticeSetlistChange[] {
    const itemByKey = new Map(items.map((item) => [sourceEntryKey(this.itemKeyParts(item)), item]));
    const changes: PracticeSetlistChange[] = [];

    for (const entry of source.entries) {
      const key = sourceEntryKey(entry);
      const item = itemByKey.get(key);
      const base = {
        practiceRoomItemId: item?.id ?? null,
        praiseSetlistItemId: entry.praiseSetlistItemId,
        choirSetlistPieceId: entry.choirSetlistPieceId,
        title: entry.snapshot.title,
      };

      if (item === undefined) {
        changes.push({ ...base, changeType: 'ADDED' });
        continue;
      }
      if (item.deleted_at !== null) {
        changes.push({ ...base, changeType: 'RESTORED' });
        continue;
      }
      const fingerprint = computePracticeSourceFingerprint(entry.snapshot);
      if (item.currentVersion?.source_fingerprint !== fingerprint) {
        changes.push({ ...base, changeType: 'CHANGED' });
      }
    }

    const sourceKeys = new Set(source.entries.map((entry) => sourceEntryKey(entry)));
    for (const item of items) {
      if (item.deleted_at !== null) continue;
      const keyParts = this.itemKeyParts(item);
      if (sourceKeys.has(sourceEntryKey(keyParts))) continue;
      changes.push({
        changeType: 'REMOVED',
        practiceRoomItemId: item.id,
        praiseSetlistItemId: item.praise_setlist_item_id,
        choirSetlistPieceId: item.choir_setlist_piece_id,
        title: '',
      });
    }

    return changes;
  }

  private async addItem(
    transaction: Prisma.TransactionClient,
    practiceRoomId: bigint,
    entry: PracticeSourceEntry,
    actorUserId: bigint,
  ): Promise<void> {
    const item = await transaction.practiceRoomItem.create({
      data: {
        practice_room_id: practiceRoomId,
        praise_setlist_item_id: entry.praiseSetlistItemId,
        choir_setlist_piece_id: entry.choirSetlistPieceId,
      },
      select: { id: true },
    });
    // 방에 처음 추가된 곡이라 v1이고 이전 버전이 없다.
    const version = await this.createSyncVersion(transaction, item.id, entry, actorUserId, {
      versionNumber: 1,
      previousVersionId: null,
    });
    await transaction.practiceRoomItem.update({
      where: { id: item.id },
      data: { current_version_id: version },
    });
  }

  /** 버전 행은 그대로 두고 곡만 보관한다. */
  private async removeItem(
    transaction: Prisma.TransactionClient,
    item: RoomItemRow,
    now = new Date(),
  ): Promise<void> {
    await transaction.practiceRoomItem.update({
      where: { id: item.id },
      data: { deleted_at: now },
    });
  }

  /** 활성 (방, 원본 곡) 유일 제약이 있어 새로 만들지 않고 같은 행을 되살린다. */
  private async restoreItem(
    transaction: Prisma.TransactionClient,
    item: RoomItemRow,
    entry: PracticeSourceEntry,
    actorUserId: bigint,
  ): Promise<void> {
    await transaction.practiceRoomItem.update({
      where: { id: item.id },
      data: { deleted_at: null },
    });
    await this.appendSyncVersion(transaction, item, entry, actorUserId);
  }

  private async appendSyncVersion(
    transaction: Prisma.TransactionClient,
    item: RoomItemRow,
    entry: PracticeSourceEntry,
    actorUserId: bigint,
  ): Promise<void> {
    const version = await this.createSyncVersion(transaction, item.id, entry, actorUserId, {
      versionNumber: (item.currentVersion?.version_number ?? 0) + 1,
      previousVersionId: item.currentVersion?.id ?? null,
    });
    await transaction.practiceRoomItem.update({
      where: { id: item.id },
      data: { current_version_id: version },
    });
  }

  /**
   * 모든 필드를 현재 원본에서 다시 만든다.
   * 연습방 안의 MANUAL_EDIT 수정은 계승하지 않는다. 원본을 가져오는 것이 목적이다.
   */
  private async createSyncVersion(
    transaction: Prisma.TransactionClient,
    practiceRoomItemId: bigint,
    entry: PracticeSourceEntry,
    actorUserId: bigint,
    chain: { versionNumber: number; previousVersionId: bigint | null },
  ): Promise<bigint> {
    const created = await withVersionNumberConflict(() =>
      transaction.practiceItemVersion.create({
        data: {
          practice_room_item_id: practiceRoomItemId,
          previous_version_id: chain.previousVersionId,
          version_source: PracticeVersionSource.SETLIST_SYNC,
          version_number: chain.versionNumber,
          source_fingerprint: computePracticeSourceFingerprint(entry.snapshot),
          source_file_id: entry.snapshot.fileId,
          title_snapshot: entry.snapshot.title,
          artist_snapshot: entry.snapshot.artist,
          sort_order: entry.snapshot.sortOrder,
          performance_key: entry.snapshot.performanceKey,
          tempo_note: entry.snapshot.tempoNote,
          repeat_note: entry.snapshot.repeatNote,
          item_note: entry.snapshot.itemNote,
          created_by_user_id: actorUserId,
        },
        select: { id: true },
      }),
    );
    return created.id;
  }

  private itemKeyParts(item: RoomItemRow) {
    return {
      praiseSetlistItemId: item.praise_setlist_item_id,
      choirSetlistPieceId: item.choir_setlist_piece_id,
    };
  }
}
