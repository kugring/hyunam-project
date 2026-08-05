import { PermissionScopeType, type Prisma } from '@prisma/client';

import { WorshipNotFoundError, type WorshipScopeType } from '../shared';
import { type PracticeSourceSnapshot } from './practice-fingerprint';

/** 원본 콘티 한 곡을 스냅샷 입력으로 정규화한 형태다. */
export interface PracticeSourceEntry {
  snapshot: PracticeSourceSnapshot;
  praiseSetlistItemId: bigint | null;
  choirSetlistPieceId: bigint | null;
  /**
   * 찬양팀 계열 판정에 쓴다. 성가대는 Song 참조가 없어 null이다.
   * fingerprint 입력에는 넣지 않는다. 넣으면 기존 fingerprint가 전부 바뀐다.
   */
  songId: bigint | null;
}

export interface PracticeSetlistSource {
  teamId: bigint;
  scopeType: WorshipScopeType;
  organizationId: bigint;
  entries: PracticeSourceEntry[];
}

/**
 * 콘티의 현재 활성 곡을 스냅샷 입력으로 읽는다.
 *
 * 연습방 생성(P3-23)과 변경 가져오기(P3-26)가 같은 결과를 봐야 하므로 한 곳에 둔다.
 * 두 곳이 따로 읽으면 정렬이나 파일 처리가 어긋나 fingerprint가 달라진다.
 */
export async function loadPraiseSetlistSource(
  transaction: Prisma.TransactionClient,
  setlistId: bigint,
): Promise<PracticeSetlistSource> {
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
          song_id: true,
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
    entries: setlist.items.map<PracticeSourceEntry>((item) => ({
      praiseSetlistItemId: item.id,
      choirSetlistPieceId: null,
      songId: item.song_id,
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
        ...fileSnapshot(item.sourceScoreFile),
      },
    })),
  };
}

export async function loadChoirSetlistSource(
  transaction: Prisma.TransactionClient,
  setlistId: bigint,
): Promise<PracticeSetlistSource> {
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
    entries: setlist.pieces.map<PracticeSourceEntry>((piece) => ({
      praiseSetlistItemId: null,
      choirSetlistPieceId: piece.id,
      songId: null,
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
        ...fileSnapshot(piece.scoreFile),
      },
    })),
  };
}

/** 원본 곡을 방의 곡과 짝지을 때 쓰는 키다. Praise와 Choir의 ID 공간이 달라 종류를 섞는다. */
export function sourceEntryKey(entry: {
  praiseSetlistItemId: bigint | null;
  choirSetlistPieceId: bigint | null;
}): string {
  return entry.praiseSetlistItemId === null
    ? `choir:${entry.choirSetlistPieceId?.toString() ?? ''}`
    : `praise:${entry.praiseSetlistItemId.toString()}`;
}

/** 삭제된 악보는 연결하지 않는다. 곡 정보는 남기고 주석·합성만 쓸 수 없게 된다. */
function fileSnapshot(file: { id: bigint; checksum: string; deleted_at: Date | null } | null) {
  if (file === null || file.deleted_at !== null) {
    return { fileId: null, fileChecksum: null };
  }
  return { fileId: file.id, fileChecksum: file.checksum };
}
