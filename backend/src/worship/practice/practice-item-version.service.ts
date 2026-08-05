import { Injectable } from '@nestjs/common';
import { PracticeVersionSource, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  isUniqueViolation,
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeNullableText,
  requireActiveScoreFile,
  validateSortOrder,
  validateWorshipId,
} from '../shared';
import { requireOpenPracticeRoom, requirePracticeRoomManageGrant } from './practice-room-access';

const MAX_PERFORMANCE_KEY_LENGTH = 20;
const MAX_TEMPO_NOTE_LENGTH = 100;
const MAX_REPEAT_NOTE_LENGTH = 200;

/**
 * 연습방 안에서 바꿀 수 있는 필드만 받는다.
 * 데이터모델 §8.3이 키·템포·반복·메모·악보·순서만 수정 대상으로 정하므로
 * `title_snapshot`·`artist_snapshot`은 입력에 없다.
 */
export interface CreateManualEditVersionInput {
  actorUserId: bigint;
  practiceRoomItemId: bigint;
  /** 교체 직전에 보고 있던 버전. 다르면 충돌로 거절한다. */
  expectedCurrentVersionId: bigint;
  sortOrder?: number;
  performanceKey?: string | null;
  tempoNote?: string | null;
  repeatNote?: string | null;
  itemNote?: string | null;
  sourceFileId?: bigint | null;
}

export interface PracticeItemVersionRecord {
  id: bigint;
  practiceRoomItemId: bigint;
  previousVersionId: bigint | null;
  versionSource: PracticeVersionSource;
  versionNumber: number;
  sourceFingerprint: string;
  sourceFileId: bigint | null;
  titleSnapshot: string;
  artistSnapshot: string | null;
  sortOrder: number;
  performanceKey: string | null;
  tempoNote: string | null;
  repeatNote: string | null;
  itemNote: string | null;
  createdByUserId: bigint;
}

interface StoredVersion {
  id: bigint;
  version_number: number;
  source_fingerprint: string;
  source_file_id: bigint | null;
  title_snapshot: string;
  artist_snapshot: string | null;
  sort_order: number;
  performance_key: string | null;
  tempo_note: string | null;
  repeat_note: string | null;
  item_note: string | null;
}

const VERSION_SELECTION = {
  id: true,
  practice_room_item_id: true,
  previous_version_id: true,
  version_source: true,
  version_number: true,
  source_fingerprint: true,
  source_file_id: true,
  title_snapshot: true,
  artist_snapshot: true,
  sort_order: true,
  performance_key: true,
  tempo_note: true,
  repeat_note: true,
  item_note: true,
  created_by_user_id: true,
} as const;

const CURRENT_VERSION_SELECTION = {
  id: true,
  version_number: true,
  source_fingerprint: true,
  source_file_id: true,
  title_snapshot: true,
  artist_snapshot: true,
  sort_order: true,
  performance_key: true,
  tempo_note: true,
  repeat_note: true,
  item_note: true,
} as const;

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
 * 연습방 곡 수정.
 *
 * 버전 행은 불변이라 수정 대신 새 버전을 쌓고 `current_version_id`를 옮긴다.
 * 삽입과 교체가 같은 트랜잭션에 있어 교체가 실패하면 방금 만든 버전도 함께 사라진다.
 */
@Injectable()
export class PracticeItemVersionService {
  constructor(private readonly prisma: PrismaService) {}

  async createManualEdit(input: CreateManualEditVersionInput): Promise<PracticeItemVersionRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.practiceRoomItemId, 'practiceRoomItemId');
    validateWorshipId(input.expectedCurrentVersionId, 'expectedCurrentVersionId');
    const patch = this.normalizePatch(input);

    return this.prisma.$transaction(async (transaction) => {
      const item = await this.requireItem(transaction, input.practiceRoomItemId);
      const owner = await requirePracticeRoomManageGrant(
        transaction,
        input.actorUserId,
        item.practice_room_id,
      );
      requireOpenPracticeRoom(owner);

      const current = await this.requireCurrentVersion(
        transaction,
        item.id,
        input.expectedCurrentVersionId,
      );
      if (patch.sourceFileId !== undefined && patch.sourceFileId !== null) {
        await requireActiveScoreFile(transaction, patch.sourceFileId);
      }

      const created = await withVersionNumberConflict(() =>
        transaction.practiceItemVersion.create({
          data: {
            practice_room_item_id: item.id,
            previous_version_id: current.id,
            version_source: PracticeVersionSource.MANUAL_EDIT,
            version_number: current.version_number + 1,
            // fingerprint는 원본 콘티 상태를 가리킨다. 연습방 안의 수정으로는 바뀌지 않는다.
            source_fingerprint: current.source_fingerprint,
            source_file_id: this.carry(patch.sourceFileId, current.source_file_id),
            title_snapshot: current.title_snapshot,
            artist_snapshot: current.artist_snapshot,
            sort_order: this.carry(patch.sortOrder, current.sort_order),
            performance_key: this.carry(patch.performanceKey, current.performance_key),
            tempo_note: this.carry(patch.tempoNote, current.tempo_note),
            repeat_note: this.carry(patch.repeatNote, current.repeat_note),
            item_note: this.carry(patch.itemNote, current.item_note),
            created_by_user_id: input.actorUserId,
          },
          select: VERSION_SELECTION,
        }),
      );

      // 기대 버전 비교. 그 사이 다른 요청이 버전을 올렸으면 0건이 되고 전체가 되돌아간다.
      const replaced = await transaction.practiceRoomItem.updateMany({
        where: {
          id: item.id,
          current_version_id: input.expectedCurrentVersionId,
          deleted_at: null,
        },
        data: { current_version_id: created.id },
      });
      if (replaced.count !== 1) {
        throw new WorshipConflictError(
          '다른 수정이 먼저 반영됐습니다. 최신 버전을 다시 확인하세요.',
        );
      }

      return this.toRecord(created);
    });
  }

  private async requireItem(
    transaction: Prisma.TransactionClient,
    practiceRoomItemId: bigint,
  ): Promise<{ id: bigint; practice_room_id: bigint; current_version_id: bigint | null }> {
    const item = await transaction.practiceRoomItem.findFirst({
      where: { id: practiceRoomItemId, deleted_at: null },
      select: { id: true, practice_room_id: true, current_version_id: true },
    });
    if (item === null) {
      throw new WorshipNotFoundError('활성 연습방 곡을 찾을 수 없습니다.');
    }
    return item;
  }

  /** 기대 버전이 실제 현재 버전이면서 이 곡의 소유 버전인지 함께 본다. */
  private async requireCurrentVersion(
    transaction: Prisma.TransactionClient,
    practiceRoomItemId: bigint,
    expectedCurrentVersionId: bigint,
  ): Promise<StoredVersion> {
    const version = await transaction.practiceItemVersion.findFirst({
      where: {
        id: expectedCurrentVersionId,
        practice_room_item_id: practiceRoomItemId,
        deleted_at: null,
        currentForItems: { some: { id: practiceRoomItemId } },
      },
      select: CURRENT_VERSION_SELECTION,
    });
    if (version === null) {
      throw new WorshipConflictError('기대한 현재 버전이 아닙니다.');
    }
    return version;
  }

  private normalizePatch(input: CreateManualEditVersionInput) {
    const patch = {
      sortOrder: input.sortOrder === undefined ? undefined : validateSortOrder(input.sortOrder),
      performanceKey:
        input.performanceKey === undefined
          ? undefined
          : normalizeNullableText(
              input.performanceKey,
              'performanceKey',
              MAX_PERFORMANCE_KEY_LENGTH,
            ),
      tempoNote:
        input.tempoNote === undefined
          ? undefined
          : normalizeNullableText(input.tempoNote, 'tempoNote', MAX_TEMPO_NOTE_LENGTH),
      repeatNote:
        input.repeatNote === undefined
          ? undefined
          : normalizeNullableText(input.repeatNote, 'repeatNote', MAX_REPEAT_NOTE_LENGTH),
      itemNote:
        input.itemNote === undefined
          ? undefined
          : normalizeNullableText(input.itemNote, 'itemNote'),
      sourceFileId: input.sourceFileId,
    };
    if (patch.sourceFileId !== undefined && patch.sourceFileId !== null) {
      validateWorshipId(patch.sourceFileId, 'sourceFileId');
    }
    if (Object.values(patch).every((value) => value === undefined)) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }
    return patch;
  }

  private carry<T>(patched: T | undefined, previous: T): T {
    return patched === undefined ? previous : patched;
  }

  private toRecord(version: {
    id: bigint;
    practice_room_item_id: bigint;
    previous_version_id: bigint | null;
    version_source: PracticeVersionSource;
    version_number: number;
    source_fingerprint: string;
    source_file_id: bigint | null;
    title_snapshot: string;
    artist_snapshot: string | null;
    sort_order: number;
    performance_key: string | null;
    tempo_note: string | null;
    repeat_note: string | null;
    item_note: string | null;
    created_by_user_id: bigint;
  }): PracticeItemVersionRecord {
    return {
      id: version.id,
      practiceRoomItemId: version.practice_room_item_id,
      previousVersionId: version.previous_version_id,
      versionSource: version.version_source,
      versionNumber: version.version_number,
      sourceFingerprint: version.source_fingerprint,
      sourceFileId: version.source_file_id,
      titleSnapshot: version.title_snapshot,
      artistSnapshot: version.artist_snapshot,
      sortOrder: version.sort_order,
      performanceKey: version.performance_key,
      tempoNote: version.tempo_note,
      repeatNote: version.repeat_note,
      itemNote: version.item_note,
      createdByUserId: version.created_by_user_id,
    };
  }
}
