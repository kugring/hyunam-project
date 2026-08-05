import { Injectable } from '@nestjs/common';
import {
  PracticeRoomStatus,
  PracticeVersionSource,
  type Prisma,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';
import { computePracticeSourceFingerprint } from './practice-fingerprint';
import {
  loadChoirSetlistSource,
  loadPraiseSetlistSource,
  type PracticeSourceEntry,
} from './practice-setlist-source';
import { PracticeInvariantError } from './practice.errors';

export interface OpenPracticeRoomInput {
  actorUserId: bigint;
  /** 정확히 하나만 준다. */
  praiseSetlistId?: bigint;
  choirSetlistId?: bigint;
}

export interface PracticeRoomItemRecord {
  id: bigint;
  praiseSetlistItemId: bigint | null;
  choirSetlistPieceId: bigint | null;
  currentVersionId: bigint;
}

export interface PracticeRoomRecord {
  id: bigint;
  teamId: bigint;
  praiseSetlistId: bigint | null;
  choirSetlistId: bigint | null;
  status: PracticeRoomStatus;
  openedByUserId: bigint;
  openedAt: Date;
  items: PracticeRoomItemRecord[];
}

/**
 * 연습방 생성.
 *
 * 콘티를 고른 시점의 활성 곡 전부를 스냅샷해 방·곡·v1 버전을 한 트랜잭션에서 만든다.
 * 생성 뒤 원본 콘티가 바뀌어도 자동 반영하지 않는다. 반영은 P3-26의 명시적 가져오기다.
 */
@Injectable()
export class PracticeRoomService {
  constructor(private readonly prisma: PrismaService) {}

  async open(input: OpenPracticeRoomInput, now = new Date()): Promise<PracticeRoomRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipNow(now);
    const selection = this.resolveSetlistSelection(input);

    return this.prisma.$transaction(async (transaction) => {
      const source =
        selection.kind === 'PRAISE'
          ? await loadPraiseSetlistSource(transaction, selection.setlistId)
          : await loadChoirSetlistSource(transaction, selection.setlistId);

      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        source.scopeType,
        source.organizationId,
      );
      if (source.entries.length === 0) {
        throw new PracticeInvariantError('활성 곡이 없는 콘티로는 연습방을 열 수 없습니다.');
      }

      const room = await transaction.practiceRoom.create({
        data: {
          team_id: source.teamId,
          praise_setlist_id: selection.kind === 'PRAISE' ? selection.setlistId : null,
          choir_setlist_id: selection.kind === 'CHOIR' ? selection.setlistId : null,
          status: PracticeRoomStatus.OPEN,
          opened_by_user_id: input.actorUserId,
          opened_at: now,
        },
        select: {
          id: true,
          team_id: true,
          praise_setlist_id: true,
          choir_setlist_id: true,
          status: true,
          opened_by_user_id: true,
          opened_at: true,
        },
      });

      const items: PracticeRoomItemRecord[] = [];
      for (const entry of source.entries) {
        items.push(
          await this.createItemWithFirstVersion(transaction, room.id, entry, input.actorUserId),
        );
      }

      return {
        id: room.id,
        teamId: room.team_id,
        praiseSetlistId: room.praise_setlist_id,
        choirSetlistId: room.choir_setlist_id,
        status: room.status,
        openedByUserId: room.opened_by_user_id,
        openedAt: room.opened_at,
        items,
      };
    });
  }

  /**
   * 곡 하나에 대해 PracticeRoomItem을 만들고 v1을 붙인다.
   *
   * `current_version_id`는 버전이 생긴 뒤에만 채울 수 있어 두 단계로 나뉘지만
   * 같은 트랜잭션 안이라 커밋 시점에는 null인 행이 남지 않는다.
   */
  private async createItemWithFirstVersion(
    transaction: Prisma.TransactionClient,
    roomId: bigint,
    entry: PracticeSourceEntry,
    actorUserId: bigint,
  ): Promise<PracticeRoomItemRecord> {
    const item = await transaction.practiceRoomItem.create({
      data: {
        practice_room_id: roomId,
        praise_setlist_item_id: entry.praiseSetlistItemId,
        choir_setlist_piece_id: entry.choirSetlistPieceId,
      },
      select: { id: true },
    });

    const version = await transaction.practiceItemVersion.create({
      data: {
        practice_room_item_id: item.id,
        previous_version_id: null,
        version_source: PracticeVersionSource.SETLIST_SNAPSHOT,
        version_number: 1,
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
    });

    await transaction.practiceRoomItem.update({
      where: { id: item.id },
      data: { current_version_id: version.id },
    });

    return {
      id: item.id,
      praiseSetlistItemId: entry.praiseSetlistItemId,
      choirSetlistPieceId: entry.choirSetlistPieceId,
      currentVersionId: version.id,
    };
  }

  private resolveSetlistSelection(input: OpenPracticeRoomInput): {
    kind: 'PRAISE' | 'CHOIR';
    setlistId: bigint;
  } {
    const hasPraise = input.praiseSetlistId !== undefined;
    const hasChoir = input.choirSetlistId !== undefined;
    if (hasPraise === hasChoir) {
      throw new PracticeInvariantError(
        '연습방은 찬양팀 콘티와 성가대 콘티 중 정확히 하나를 가져야 합니다.',
      );
    }
    if (hasPraise) {
      validateWorshipId(input.praiseSetlistId as bigint, 'praiseSetlistId');
      return { kind: 'PRAISE', setlistId: input.praiseSetlistId as bigint };
    }
    validateWorshipId(input.choirSetlistId as bigint, 'choirSetlistId');
    return { kind: 'CHOIR', setlistId: input.choirSetlistId as bigint };
  }
}
