import type { PrismaService } from '@/common/database';

import { PraiseSetlistItemService } from './praise-setlist-item.service';
import {
  WorshipConflictError,
  WorshipForbiddenError,
  WorshipInputError,
  WorshipNotFoundError,
} from '../shared';

const ACTOR_ID = 7n;
const PRAISE_ID = 21n;
const SETLIST_ID = 61n;
const ITEM_ID = 71n;
const SONG_ID = 41n;
const FILE_ID = 51n;
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedSetlist(overrides: Record<string, unknown> = {}) {
  return {
    id: SETLIST_ID,
    praise_id: PRAISE_ID,
    service_occurrence_id: null,
    title: '콘티',
    service_date: new Date('2026-08-09T00:00:00.000Z'),
    scripture_reference: null,
    theme: null,
    leader_note: null,
    created_by_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function storedItem(overrides: Record<string, unknown> = {}) {
  return {
    id: ITEM_ID,
    praise_setlist_id: SETLIST_ID,
    song_id: SONG_ID,
    sort_order: 1,
    performance_key: null,
    tempo_note: null,
    repeat_note: null,
    duration_seconds: null,
    source_score_file_id: null,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    song: { findFirst: jest.fn().mockResolvedValue({ id: SONG_ID }) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: FILE_ID }) },
    praiseSetlist: { findFirst: jest.fn().mockResolvedValue(storedSetlist()) },
    praiseSetlistItem: {
      findFirst: jest.fn().mockResolvedValue(storedItem()),
      findMany: jest.fn().mockResolvedValue([
        storedItem({ id: 71n, sort_order: 1 }),
        storedItem({ id: 72n, sort_order: 2 }),
        storedItem({ id: 73n, sort_order: 3 }),
      ]),
      create: jest.fn().mockResolvedValue(storedItem()),
      update: jest.fn().mockResolvedValue(storedItem()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): PraiseSetlistItemService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PraiseSetlistItemService(prisma);
}

function uniqueViolation() {
  return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
}

describe('PraiseSetlistItemService.add', () => {
  it('활성 콘티에 곡을 추가한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      praiseSetlistId: SETLIST_ID,
      songId: SONG_ID,
      sortOrder: 1,
      performanceKey: '  G  ',
    });

    expect(transaction.praiseSetlistItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          praise_setlist_id: SETLIST_ID,
          song_id: SONG_ID,
          sort_order: 1,
          performance_key: 'G',
          tempo_note: null,
          repeat_note: null,
          duration_seconds: null,
          source_score_file_id: null,
        },
      }),
    );
  });

  it('보관된 콘티에는 곡을 추가할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipNotFoundError);
    expect(transaction.praiseSetlistItem.create).not.toHaveBeenCalled();
  });

  it('삭제된 Song은 연결하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.song.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('sort_order가 겹치면 유일 제약 위반을 충돌로 옮긴다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlistItem.create.mockRejectedValue(uniqueViolation());

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('유일 제약이 아닌 오류는 그대로 올린다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlistItem.create.mockRejectedValue(new Error('connection lost'));

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
      }),
    ).rejects.toThrow('connection lost');
  });

  it('ORG_MANAGE 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipForbiddenError);
  });

  it('sortOrder와 연주 정보를 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1.5,
      }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
        performanceKey: '가'.repeat(21),
      }),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('PraiseSetlistItemService.update', () => {
  it('연주 정보를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      praiseSetlistItemId: ITEM_ID,
      tempoNote: null,
    });

    expect(transaction.praiseSetlistItem.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { tempo_note: null } }),
    );
  });

  it('sort_order 이동이 겹치면 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlistItem.update.mockRejectedValue(uniqueViolation());

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        praiseSetlistItemId: ITEM_ID,
        sortOrder: 2,
      }),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('악보 파일을 바꿀 때 활성 FileObject를 요구한다', async () => {
    const transaction = transactionHarness();
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        praiseSetlistItemId: ITEM_ID,
        sourceScoreFileId: FILE_ID,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('악보 파일을 null로 지울 때는 조회하지 않는다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      praiseSetlistItemId: ITEM_ID,
      sourceScoreFileId: null,
    });

    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, praiseSetlistItemId: ITEM_ID }),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('PraiseSetlistItemService.archive와 restore', () => {
  it('곡을 보관한다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, praiseSetlistItemId: ITEM_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlistItem.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, praiseSetlistItemId: ITEM_ID }, NOW),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('보관 사이에 sort_order가 쓰였으면 복원이 충돌한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlistItem.findFirst.mockResolvedValue(storedItem({ deleted_at: NOW }));
    transaction.praiseSetlistItem.updateMany.mockRejectedValue(uniqueViolation());

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, praiseSetlistItemId: ITEM_ID }),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('보관된 곡을 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlistItem.findFirst.mockResolvedValue(storedItem({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      praiseSetlistItemId: ITEM_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('보관된 콘티의 곡은 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlistItem.findFirst.mockResolvedValue(storedItem({ deleted_at: NOW }));
    transaction.praiseSetlist.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, praiseSetlistItemId: ITEM_ID }),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});

describe('PraiseSetlistItemService.duration·reorder', () => {
  it('duration_seconds 경계값 1·36000·null을 허용한다', async () => {
    const transaction = transactionHarness();
    await service(transaction).add({
      actorUserId: ACTOR_ID,
      praiseSetlistId: SETLIST_ID,
      songId: SONG_ID,
      sortOrder: 1,
      durationSeconds: 1,
    });
    expect(transaction.praiseSetlistItem.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ duration_seconds: 1 }) }),
    );

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      praiseSetlistId: SETLIST_ID,
      songId: SONG_ID,
      sortOrder: 2,
      durationSeconds: 36_000,
    });
    expect(transaction.praiseSetlistItem.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ duration_seconds: 36_000 }) }),
    );
  });

  it('duration_seconds 0·36001·음수를 거절한다', async () => {
    const transaction = transactionHarness();
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
        durationSeconds: 0,
      }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
        durationSeconds: 36_001,
      }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        songId: SONG_ID,
        sortOrder: 1,
        durationSeconds: -3,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('역순 재배열은 임시 오프셋 후 1..n을 쓴다', async () => {
    const transaction = transactionHarness();
    const updates: Array<{ id: bigint; sort_order: number }> = [];
    transaction.praiseSetlistItem.update.mockImplementation(
      async ({ where, data }: { where: { id: bigint }; data: { sort_order: number } }) => {
        updates.push({ id: where.id, sort_order: data.sort_order });
        return storedItem({ id: where.id, sort_order: data.sort_order });
      },
    );

    await service(transaction).reorder({
      actorUserId: ACTOR_ID,
      praiseSetlistId: SETLIST_ID,
      orderedIds: [73n, 72n, 71n],
      expectedItemCount: 3,
    });

    expect(updates.slice(0, 3).map((row) => row.sort_order)).toEqual([4, 5, 6]);
    expect(updates.slice(3)).toEqual([
      { id: 73n, sort_order: 1 },
      { id: 72n, sort_order: 2 },
      { id: 71n, sort_order: 3 },
    ]);
  });

  it('expected_item_count 불일치·집합 불일치는 409이며 쓰지 않는다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).reorder({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        orderedIds: [71n, 72n, 73n],
        expectedItemCount: 2,
      }),
    ).rejects.toThrow(WorshipConflictError);

    await expect(
      service(transaction).reorder({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        orderedIds: [71n, 72n, 99n],
        expectedItemCount: 3,
      }),
    ).rejects.toThrow(WorshipConflictError);

    expect(transaction.praiseSetlistItem.update).not.toHaveBeenCalled();
  });
});
