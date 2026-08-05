import { PermissionScopeType } from '@prisma/client';

import { WorshipNotFoundError } from '../shared';
import {
  loadChoirSetlistSource,
  loadPraiseSetlistSource,
  sourceEntryKey,
} from './practice-setlist-source';

const PRAISE_SETLIST_ID = 61n;
const CHOIR_SETLIST_ID = 111n;

function transactionHarness() {
  return {
    praiseSetlist: {
      findFirst: jest.fn().mockResolvedValue({
        praise: { id: 21n, team_id: 11n },
        items: [
          {
            id: 71n,
            sort_order: 1,
            performance_key: 'G',
            tempo_note: null,
            repeat_note: null,
            song_id: 41n,
            song: { title: '주 은혜임을', artist: '어노인팅' },
            sourceScoreFile: { id: 51n, checksum: 'a'.repeat(64), deleted_at: null },
          },
        ],
      }),
    },
    choirSetlist: {
      findFirst: jest.fn().mockResolvedValue({
        choir: { id: 22n, team_id: 11n },
        pieces: [
          {
            id: 121n,
            title: '주 하나님 지으신 모든 세계',
            sort_order: 1,
            note: '4부 합창',
            scoreFile: { id: 52n, checksum: 'b'.repeat(64), deleted_at: null },
          },
        ],
      }),
    },
  };
}

describe('loadPraiseSetlistSource', () => {
  it('찬양팀 곡을 스냅샷 입력으로 정규화한다', async () => {
    const transaction = transactionHarness();

    const source = await loadPraiseSetlistSource(transaction as never, PRAISE_SETLIST_ID);

    expect(source).toEqual({
      teamId: 11n,
      organizationId: 21n,
      scopeType: PermissionScopeType.PRAISE,
      entries: [
        {
          praiseSetlistItemId: 71n,
          choirSetlistPieceId: null,
          songId: 41n,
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
        },
      ],
    });
  });

  it('활성 곡만 sort_order 순서로 읽는다', async () => {
    const transaction = transactionHarness();

    await loadPraiseSetlistSource(transaction as never, PRAISE_SETLIST_ID);

    expect(transaction.praiseSetlist.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: PRAISE_SETLIST_ID, deleted_at: null, praise: { deleted_at: null } },
        select: expect.objectContaining({
          items: expect.objectContaining({
            where: { deleted_at: null },
            orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          }),
        }),
      }),
    );
  });

  it('삭제된 악보는 연결하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue({
      praise: { id: 21n, team_id: 11n },
      items: [
        {
          id: 71n,
          sort_order: 1,
          performance_key: null,
          tempo_note: null,
          repeat_note: null,
          song_id: 41n,
          song: { title: '곡', artist: null },
          sourceScoreFile: { id: 51n, checksum: 'a'.repeat(64), deleted_at: new Date() },
        },
      ],
    });

    const source = await loadPraiseSetlistSource(transaction as never, PRAISE_SETLIST_ID);

    expect(source.entries[0].snapshot.fileId).toBeNull();
    expect(source.entries[0].snapshot.fileChecksum).toBeNull();
  });

  it('활성 콘티가 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(null);

    await expect(
      loadPraiseSetlistSource(transaction as never, PRAISE_SETLIST_ID),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});

describe('loadChoirSetlistSource', () => {
  it('성가대 곡목은 artist와 연주 정보가 null이고 note가 itemNote로 간다', async () => {
    const transaction = transactionHarness();

    const source = await loadChoirSetlistSource(transaction as never, CHOIR_SETLIST_ID);

    expect(source.scopeType).toBe(PermissionScopeType.CHOIR);
    // 성가대는 Song 참조가 없어 계열 판정에 쓸 songId가 없다.
    expect(source.entries[0].songId).toBeNull();
    expect(source.entries[0].snapshot).toEqual(
      expect.objectContaining({
        kind: 'CHOIR_SETLIST_PIECE',
        artist: null,
        performanceKey: null,
        tempoNote: null,
        repeatNote: null,
        itemNote: '4부 합창',
      }),
    );
  });

  it('활성 콘티가 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.findFirst.mockResolvedValue(null);

    await expect(loadChoirSetlistSource(transaction as never, CHOIR_SETLIST_ID)).rejects.toThrow(
      WorshipNotFoundError,
    );
  });
});

describe('sourceEntryKey', () => {
  it('Praise와 Choir의 ID 공간을 섞지 않는다', () => {
    expect(sourceEntryKey({ praiseSetlistItemId: 1n, choirSetlistPieceId: null })).toBe(
      'praise:1',
    );
    expect(sourceEntryKey({ praiseSetlistItemId: null, choirSetlistPieceId: 1n })).toBe('choir:1');
    expect(sourceEntryKey({ praiseSetlistItemId: 1n, choirSetlistPieceId: null })).not.toBe(
      sourceEntryKey({ praiseSetlistItemId: null, choirSetlistPieceId: 1n }),
    );
  });
});
