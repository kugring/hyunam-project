import type { Prisma } from '@prisma/client';

import { validateWorshipId } from '../shared';
import { type PracticeSourceEntry } from './practice-setlist-source';
import { PracticeInvariantError } from './practice.errors';

export interface PreviousPracticeChoice {
  /** 둘 중 정확히 하나만 준다. 어느 콘티 곡에 대한 선택인지 가리킨다. */
  praiseSetlistItemId?: bigint;
  choirSetlistPieceId?: bigint;
  previousVersionId: bigint;
}

export interface PreviousPracticeCandidate {
  versionId: bigint;
  practiceRoomId: bigint;
  versionNumber: number;
  titleSnapshot: string;
  performanceKey: string | null;
  tempoNote: string | null;
  repeatNote: string | null;
  itemNote: string | null;
  sourceFileId: bigint | null;
}

/** 이전 버전에서 이어받는 값들. 콘티가 정하는 제목·순서는 여기 없다. */
export interface PreviousPracticeCarryOver {
  performanceKey: string | null;
  tempoNote: string | null;
  repeatNote: string | null;
  itemNote: string | null;
  sourceFileId: bigint | null;
}

const CANDIDATE_SELECTION = {
  id: true,
  version_number: true,
  title_snapshot: true,
  performance_key: true,
  tempo_note: true,
  repeat_note: true,
  item_note: true,
  source_file_id: true,
  practiceRoomItem: { select: { practice_room_id: true } },
} as const;

/**
 * 같은 Team 안에서 이 곡과 같은 계열인 이전 연습 버전을 찾는다.
 *
 * 계열 판정은 2026-08-05 사용자 결정을 따른다.
 * 찬양팀은 `song_id`가 같은 콘티 곡, 성가대는 제목이 정확히 같은 곡목이다.
 * 성가대에 `Song` 참조가 없어 제목 문자열이 유일한 단서다.
 */
export function previousPracticeWhere(
  teamId: bigint,
  entry: PracticeSourceEntry,
  songId: bigint | null,
): Prisma.PracticeItemVersionWhereInput {
  const sourceMatch: Prisma.PracticeRoomItemWhereInput =
    entry.praiseSetlistItemId === null
      ? { choirSetlistPiece: { title: entry.snapshot.title, deleted_at: null } }
      : { praiseSetlistItem: { song_id: songId as bigint, deleted_at: null } };

  return {
    deleted_at: null,
    practiceRoomItem: {
      deleted_at: null,
      practiceRoom: { team_id: teamId, deleted_at: null },
      ...sourceMatch,
    },
  };
}

export async function listPreviousPracticeCandidates(
  transaction: Prisma.TransactionClient,
  teamId: bigint,
  entry: PracticeSourceEntry,
  songId: bigint | null,
): Promise<PreviousPracticeCandidate[]> {
  const versions = await transaction.practiceItemVersion.findMany({
    where: previousPracticeWhere(teamId, entry, songId),
    // 최신 연습이 먼저 보이도록 ID 내림차순. 버전 ID는 단조 증가한다.
    orderBy: { id: 'desc' },
    select: CANDIDATE_SELECTION,
  });

  return versions.map((version) => ({
    versionId: version.id,
    practiceRoomId: version.practiceRoomItem.practice_room_id,
    versionNumber: version.version_number,
    titleSnapshot: version.title_snapshot,
    performanceKey: version.performance_key,
    tempoNote: version.tempo_note,
    repeatNote: version.repeat_note,
    itemNote: version.item_note,
    sourceFileId: version.source_file_id,
  }));
}

/**
 * 선택한 버전이 실제로 계열·Team 조건을 만족하는지 확정 트랜잭션에서 다시 본다.
 * 후보 조회와 선택 사이에 콘티나 연습방이 바뀔 수 있어 목록을 그대로 믿지 않는다.
 */
export async function loadPreviousPracticeCarryOver(
  transaction: Prisma.TransactionClient,
  teamId: bigint,
  entry: PracticeSourceEntry,
  songId: bigint | null,
  previousVersionId: bigint,
): Promise<PreviousPracticeCarryOver> {
  validateWorshipId(previousVersionId, 'previousVersionId');
  const version = await transaction.practiceItemVersion.findFirst({
    where: { id: previousVersionId, ...previousPracticeWhere(teamId, entry, songId) },
    select: CANDIDATE_SELECTION,
  });
  if (version === null) {
    throw new PracticeInvariantError(
      '선택한 이전 연습 버전이 같은 팀의 같은 곡이 아닙니다.',
    );
  }

  return {
    performanceKey: version.performance_key,
    tempoNote: version.tempo_note,
    repeatNote: version.repeat_note,
    itemNote: version.item_note,
    sourceFileId: version.source_file_id,
  };
}

/**
 * 곡별 선택을 짝짓기 키로 정리한다.
 * 같은 곡을 두 번 고르거나 원본 지정이 애매하면 여기서 걸러진다.
 */
export function indexPreviousPracticeChoices(
  choices: readonly PreviousPracticeChoice[],
): Map<string, bigint> {
  const indexed = new Map<string, bigint>();
  for (const choice of choices) {
    const hasPraise = choice.praiseSetlistItemId !== undefined;
    const hasChoir = choice.choirSetlistPieceId !== undefined;
    if (hasPraise === hasChoir) {
      throw new PracticeInvariantError(
        '이전 연습 선택은 찬양팀 콘티 곡과 성가대 곡목 중 정확히 하나를 가리켜야 합니다.',
      );
    }
    const key = hasPraise
      ? `praise:${(choice.praiseSetlistItemId as bigint).toString()}`
      : `choir:${(choice.choirSetlistPieceId as bigint).toString()}`;
    if (indexed.has(key)) {
      throw new PracticeInvariantError('같은 곡에 이전 연습 선택이 둘 이상입니다.');
    }
    indexed.set(key, choice.previousVersionId);
  }
  return indexed;
}
