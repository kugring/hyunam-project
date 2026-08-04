import { Injectable } from '@nestjs/common';
import {
  PermissionScopeType,
  PracticeRoomStatus,
  PracticeVersionSource,
  type Prisma,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  WorshipNotFoundError,
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
  type WorshipScopeType,
} from '../shared';
import {
  computePracticeSourceFingerprint,
  type PracticeSourceSnapshot,
} from './practice-fingerprint';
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

/** 원본 콘티 한 곡을 스냅샷 입력으로 정규화한 형태다. */
interface SourceEntry {
  snapshot: PracticeSourceSnapshot;
  praiseSetlistItemId: bigint | null;
  choirSetlistPieceId: bigint | null;
}

/**
 * 연습방 생성.
 *
 * 콘티를 고른 시점의 활성 곡 전부를 스냅샷해 방·곡·v1 버전을 한 트랜잭션에서 만든다.
 * 생성 뒤 원본 콘티가 바뀌어도 자동 반영하지 않는다. 반영은 P3-25의 명시적 가져오기다.
 */
@Injectable()
export class PracticeRoomService {
  constructor(private readonly prisma: PrismaService) {}

  async open(input: OpenPracticeRoomInput, now = new Date()): Promise<PracticeRoomRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipNow(now);
    const source = this.resolveSetlistSelection(input);

    return this.prisma.$transaction(async (transaction) => {
      const organization =
        source.kind === 'PRAISE'
          ? await this.loadPraiseSetlist(transaction, source.setlistId)
          : await this.loadChoirSetlist(transaction, source.setlistId);

      await requireOrganizationManageGrant(
        transaction,
        input.actorUserId,
        organization.scopeType,
        organization.organizationId,
      );
      if (organization.entries.length === 0) {
        throw new PracticeInvariantError('활성 곡이 없는 콘티로는 연습방을 열 수 없습니다.');
      }

      const room = await transaction.practiceRoom.create({
        data: {
          team_id: organization.teamId,
          praise_setlist_id: source.kind === 'PRAISE' ? source.setlistId : null,
          choir_setlist_id: source.kind === 'CHOIR' ? source.setlistId : null,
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
      for (const entry of organization.entries) {
        items.push(await this.createItemWithFirstVersion(transaction, room.id, entry, input.actorUserId));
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
    entry: SourceEntry,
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

  private async loadPraiseSetlist(transaction: Prisma.TransactionClient, setlistId: bigint) {
    const setlist = await transaction.praiseSetlist.findFirst({
      where: { id: setlistId, deleted_at: null, praise: { deleted_at: null } },
      select: {
        praise: { select: { id: true, team_id: true } },
        items: {
          where: { deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            sort_order: true,
            performance_key: true,
            tempo_note: true,
            repeat_note: true,
            song: { select: { title: true, artist: true } },
            sourceScoreFile: { select: { id: true, checksum: true, deleted_at: true } },
          },
        },
      },
    });
    if (setlist === null) {
      throw new WorshipNotFoundError('활성 찬양팀 콘티를 찾을 수 없습니다.');
    }

    return {
      teamId: setlist.praise.team_id,
      organizationId: setlist.praise.id,
      scopeType: PermissionScopeType.PRAISE as WorshipScopeType,
      entries: setlist.items.map<SourceEntry>((item) => ({
        praiseSetlistItemId: item.id,
        choirSetlistPieceId: null,
        snapshot: {
          kind: 'PRAISE_SETLIST_ITEM',
          sourceId: item.id,
          title: item.song.title,
          artist: item.song.artist,
          sortOrder: item.sort_order,
          performanceKey: item.performance_key,
          tempoNote: item.tempo_note,
          repeatNote: item.repeat_note,
          itemNote: null,
          ...this.fileSnapshot(item.sourceScoreFile),
        },
      })),
    };
  }

  private async loadChoirSetlist(transaction: Prisma.TransactionClient, setlistId: bigint) {
    const setlist = await transaction.choirSetlist.findFirst({
      where: { id: setlistId, deleted_at: null, choir: { deleted_at: null } },
      select: {
        choir: { select: { id: true, team_id: true } },
        pieces: {
          where: { deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            title: true,
            sort_order: true,
            note: true,
            scoreFile: { select: { id: true, checksum: true, deleted_at: true } },
          },
        },
      },
    });
    if (setlist === null) {
      throw new WorshipNotFoundError('활성 성가대 콘티를 찾을 수 없습니다.');
    }

    return {
      teamId: setlist.choir.team_id,
      organizationId: setlist.choir.id,
      scopeType: PermissionScopeType.CHOIR as WorshipScopeType,
      entries: setlist.pieces.map<SourceEntry>((piece) => ({
        praiseSetlistItemId: null,
        choirSetlistPieceId: piece.id,
        snapshot: {
          kind: 'CHOIR_SETLIST_PIECE',
          sourceId: piece.id,
          title: piece.title,
          artist: null,
          sortOrder: piece.sort_order,
          performanceKey: null,
          tempoNote: null,
          repeatNote: null,
          itemNote: piece.note,
          ...this.fileSnapshot(piece.scoreFile),
        },
      })),
    };
  }

  /** 삭제된 악보는 연결하지 않는다. 곡 정보는 남기고 주석·합성만 쓸 수 없게 된다. */
  private fileSnapshot(file: { id: bigint; checksum: string; deleted_at: Date | null } | null) {
    if (file === null || file.deleted_at !== null) {
      return { fileId: null, fileChecksum: null };
    }
    return { fileId: file.id, fileChecksum: file.checksum };
  }

  private resolveSetlistSelection(
    input: OpenPracticeRoomInput,
  ): { kind: 'PRAISE' | 'CHOIR'; setlistId: bigint } {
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
