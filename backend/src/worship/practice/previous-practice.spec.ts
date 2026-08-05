import {
  indexPreviousPracticeChoices,
  listPreviousPracticeCandidates,
  loadPreviousPracticeCarryOver,
  previousPracticeWhere,
} from './previous-practice';
import { PracticeInvariantError } from './practice.errors';
import type { PracticeSourceEntry } from './practice-setlist-source';

const TEAM_ID = 11n;
const SONG_ID = 41n;
const VERSION_ID = 301n;

function praiseEntry(): PracticeSourceEntry {
  return {
    praiseSetlistItemId: 71n,
    choirSetlistPieceId: null,
    songId: SONG_ID,
    snapshot: {
      kind: 'PRAISE_SETLIST_ITEM',
      sourceId: 71n,
      title: '주 은혜임을',
      artist: '어노인팅',
      sortOrder: 1,
      performanceKey: 'G',
      tempoNote: null,
      repeatNote: null,
      itemNote: null,
      fileId: 51n,
      fileChecksum: 'a'.repeat(64),
    },
  };
}

function choirEntry(): PracticeSourceEntry {
  return {
    praiseSetlistItemId: null,
    choirSetlistPieceId: 121n,
    songId: null,
    snapshot: {
      kind: 'CHOIR_SETLIST_PIECE',
      sourceId: 121n,
      title: '주 하나님 지으신 모든 세계',
      artist: null,
      sortOrder: 1,
      performanceKey: null,
      tempoNote: null,
      repeatNote: null,
      itemNote: '4부 합창',
      fileId: null,
      fileChecksum: null,
    },
  };
}

function storedVersion(overrides: Record<string, unknown> = {}) {
  return {
    id: VERSION_ID,
    version_number: 3,
    title_snapshot: '주 은혜임을',
    performance_key: 'A',
    tempo_note: '♩=68',
    repeat_note: null,
    item_note: '2절 생략',
    source_file_id: 52n,
    practiceRoomItem: { practice_room_id: 151n },
    ...overrides,
  };
}

function transactionHarness(versions: unknown[] = [storedVersion()]) {
  return {
    practiceItemVersion: {
      findMany: jest.fn().mockResolvedValue(versions),
      findFirst: jest.fn().mockResolvedValue(versions[0] ?? null),
    },
  };
}

describe('previousPracticeWhere 계열 판정', () => {
  it('찬양팀은 같은 Team과 같은 song_id로 좁힌다', () => {
    expect(previousPracticeWhere(TEAM_ID, praiseEntry(), SONG_ID)).toEqual({
      deleted_at: null,
      practiceRoomItem: {
        deleted_at: null,
        practiceRoom: { team_id: TEAM_ID, deleted_at: null },
        praiseSetlistItem: { song_id: SONG_ID, deleted_at: null },
      },
    });
  });

  it('성가대는 같은 Team과 곡목 제목 완전 일치로 좁힌다', () => {
    expect(previousPracticeWhere(TEAM_ID, choirEntry(), null)).toEqual({
      deleted_at: null,
      practiceRoomItem: {
        deleted_at: null,
        practiceRoom: { team_id: TEAM_ID, deleted_at: null },
        choirSetlistPiece: { title: '주 하나님 지으신 모든 세계', deleted_at: null },
      },
    });
  });

  it('삭제된 방·곡·버전을 후보에서 뺀다', () => {
    const where = previousPracticeWhere(TEAM_ID, praiseEntry(), SONG_ID);

    expect(where.deleted_at).toBeNull();
    expect(where.practiceRoomItem).toEqual(
      expect.objectContaining({
        deleted_at: null,
        practiceRoom: expect.objectContaining({ deleted_at: null }),
      }),
    );
  });
});

describe('listPreviousPracticeCandidates', () => {
  it('최신 연습이 먼저 오도록 ID 내림차순으로 읽는다', async () => {
    const transaction = transactionHarness();

    const candidates = await listPreviousPracticeCandidates(
      transaction as never,
      TEAM_ID,
      praiseEntry(),
      SONG_ID,
    );

    expect(transaction.practiceItemVersion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { id: 'desc' } }),
    );
    expect(candidates).toEqual([
      {
        versionId: VERSION_ID,
        practiceRoomId: 151n,
        versionNumber: 3,
        titleSnapshot: '주 은혜임을',
        performanceKey: 'A',
        tempoNote: '♩=68',
        repeatNote: null,
        itemNote: '2절 생략',
        sourceFileId: 52n,
      },
    ]);
  });

  it('후보가 없으면 빈 목록이다', async () => {
    const transaction = transactionHarness([]);

    await expect(
      listPreviousPracticeCandidates(transaction as never, TEAM_ID, praiseEntry(), SONG_ID),
    ).resolves.toEqual([]);
  });
});

describe('loadPreviousPracticeCarryOver', () => {
  it('이어받을 값만 돌려준다', async () => {
    const transaction = transactionHarness();

    await expect(
      loadPreviousPracticeCarryOver(
        transaction as never,
        TEAM_ID,
        praiseEntry(),
        SONG_ID,
        VERSION_ID,
      ),
    ).resolves.toEqual({
      performanceKey: 'A',
      tempoNote: '♩=68',
      repeatNote: null,
      itemNote: '2절 생략',
      sourceFileId: 52n,
    });
  });

  it('계열 조건을 확정 시점에 다시 확인한다', async () => {
    const transaction = transactionHarness();

    await loadPreviousPracticeCarryOver(
      transaction as never,
      TEAM_ID,
      praiseEntry(),
      SONG_ID,
      VERSION_ID,
    );

    expect(transaction.practiceItemVersion.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: VERSION_ID,
          practiceRoomItem: expect.objectContaining({
            praiseSetlistItem: { song_id: SONG_ID, deleted_at: null },
          }),
        }),
      }),
    );
  });

  it('다른 팀이거나 다른 곡이면 거절한다', async () => {
    const transaction = transactionHarness([]);
    transaction.practiceItemVersion.findFirst.mockResolvedValue(null);

    await expect(
      loadPreviousPracticeCarryOver(
        transaction as never,
        TEAM_ID,
        praiseEntry(),
        SONG_ID,
        VERSION_ID,
      ),
    ).rejects.toThrow(PracticeInvariantError);
  });
});

describe('indexPreviousPracticeChoices', () => {
  it('빈 선택은 빈 map이다', () => {
    expect(indexPreviousPracticeChoices([]).size).toBe(0);
  });

  it('찬양팀과 성가대 선택을 종류별 키로 정리한다', () => {
    const indexed = indexPreviousPracticeChoices([
      { praiseSetlistItemId: 71n, previousVersionId: 301n },
      { choirSetlistPieceId: 71n, previousVersionId: 302n },
    ]);

    // ID가 같아도 종류가 다르면 다른 곡이다.
    expect(indexed.get('praise:71')).toBe(301n);
    expect(indexed.get('choir:71')).toBe(302n);
  });

  it('원본을 둘 다 주거나 하나도 안 주면 거절한다', () => {
    expect(() =>
      indexPreviousPracticeChoices([
        { praiseSetlistItemId: 71n, choirSetlistPieceId: 121n, previousVersionId: 301n },
      ]),
    ).toThrow(PracticeInvariantError);
    expect(() => indexPreviousPracticeChoices([{ previousVersionId: 301n }])).toThrow(
      PracticeInvariantError,
    );
  });

  it('같은 곡에 선택이 둘이면 거절한다', () => {
    expect(() =>
      indexPreviousPracticeChoices([
        { praiseSetlistItemId: 71n, previousVersionId: 301n },
        { praiseSetlistItemId: 71n, previousVersionId: 302n },
      ]),
    ).toThrow(PracticeInvariantError);
  });
});
