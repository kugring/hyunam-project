import type { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipForbiddenError,
  WorshipInputError,
  WorshipNotFoundError,
} from '../shared';
import { ChoirSetlistPieceService } from './choir-setlist-piece.service';

const ACTOR_ID = 7n;
const CHOIR_ID = 22n;
const SETLIST_ID = 111n;
const PIECE_ID = 121n;
const FILE_ID = 51n;
const NOW = new Date('2026-08-05T09:10:11.012Z');

function storedSetlist(overrides: Record<string, unknown> = {}) {
  return {
    id: SETLIST_ID,
    choir_id: CHOIR_ID,
    service_occurrence_id: null,
    title: '찬양',
    service_date: new Date('2026-08-09T00:00:00.000Z'),
    note: null,
    created_by_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function storedPiece(overrides: Record<string, unknown> = {}) {
  return {
    id: PIECE_ID,
    choir_setlist_id: SETLIST_ID,
    title: '주 하나님 지으신 모든 세계',
    sort_order: 1,
    duration_seconds: null,
    score_file_id: null,
    note: null,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: FILE_ID }) },
    choirSetlist: { findFirst: jest.fn().mockResolvedValue(storedSetlist()) },
    choirSetlistPiece: {
      findFirst: jest.fn().mockResolvedValue(storedPiece()),
      findMany: jest.fn().mockResolvedValue([
        storedPiece({ id: 121n, sort_order: 1 }),
        storedPiece({ id: 122n, sort_order: 2 }),
      ]),
      create: jest.fn().mockResolvedValue(storedPiece()),
      update: jest.fn().mockResolvedValue(storedPiece()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): ChoirSetlistPieceService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new ChoirSetlistPieceService(prisma);
}

describe('ChoirSetlistPieceService.add', () => {
  it('Song 참조 없이 곡목 제목만으로 추가한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      choirSetlistId: SETLIST_ID,
      title: '  주 하나님 지으신 모든 세계  ',
      sortOrder: 1,
    });

    expect(transaction.choirSetlistPiece.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          choir_setlist_id: SETLIST_ID,
          title: '주 하나님 지으신 모든 세계',
          sort_order: 1,
          duration_seconds: null,
          score_file_id: null,
          note: null,
        },
      }),
    );
  });

  it('sort_order 중복을 앱에서 막지 않는다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      choirSetlistId: SETLIST_ID,
      title: '같은 순서 곡',
      sortOrder: 1,
    });

    // Praise와 달리 활성 유일 제약이 없어 사전 조회도 하지 않는다.
    expect(transaction.choirSetlistPiece.findFirst).not.toHaveBeenCalled();
    expect(transaction.choirSetlistPiece.create).toHaveBeenCalled();
  });

  it('보관된 콘티에는 곡목을 추가할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '곡목',
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipNotFoundError);
    expect(transaction.choirSetlistPiece.create).not.toHaveBeenCalled();
  });

  it('삭제된 악보 FileObject는 연결하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '곡목',
        sortOrder: 1,
        scoreFileId: FILE_ID,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('악보가 null이면 조회하지 않는다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      choirSetlistId: SETLIST_ID,
      title: '곡목',
      sortOrder: 1,
    });

    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('ORG_MANAGE 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '곡목',
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipForbiddenError);
  });

  it('제목과 sortOrder를 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '   ',
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '가'.repeat(201),
        sortOrder: 1,
      }),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '곡목',
        sortOrder: 1.5,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('음수 sortOrder는 허용한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '곡목',
        sortOrder: -3,
      }),
    ).resolves.toBeDefined();
  });
});

describe('ChoirSetlistPieceService.update', () => {
  it('note를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      choirSetlistPieceId: PIECE_ID,
      note: null,
    });

    expect(transaction.choirSetlistPiece.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { note: null } }),
    );
  });

  it('악보를 바꿀 때 활성 FileObject를 요구한다', async () => {
    const transaction = transactionHarness();
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        choirSetlistPieceId: PIECE_ID,
        scoreFileId: 52n,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('sort_order를 겹치게 바꿔도 충돌하지 않는다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        choirSetlistPieceId: PIECE_ID,
        sortOrder: 1,
      }),
    ).resolves.toBeDefined();
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, choirSetlistPieceId: PIECE_ID }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('보관된 콘티의 곡목은 수정하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        choirSetlistPieceId: PIECE_ID,
        title: '수정',
      }),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});

describe('ChoirSetlistPieceService.archive와 restore', () => {
  it('곡목을 보관한다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, choirSetlistPieceId: PIECE_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlistPiece.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, choirSetlistPieceId: PIECE_ID }, NOW),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('보관된 곡목을 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlistPiece.findFirst.mockResolvedValue(storedPiece({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      choirSetlistPieceId: PIECE_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('보관되지 않은 곡목은 복원 대상이 아니다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlistPiece.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, choirSetlistPieceId: PIECE_ID }),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});

describe('ChoirSetlistPieceService.reorder', () => {
  it('역순 재배열과 집합 불일치 409를 처리한다', async () => {
    const transaction = transactionHarness();
    const updates: Array<{ id: bigint; sort_order: number }> = [];
    transaction.choirSetlistPiece.update.mockImplementation(
      async ({ where, data }: { where: { id: bigint }; data: { sort_order: number } }) => {
        updates.push({ id: where.id, sort_order: data.sort_order });
        return storedPiece({ id: where.id, sort_order: data.sort_order });
      },
    );

    await service(transaction).reorder({
      actorUserId: ACTOR_ID,
      choirSetlistId: SETLIST_ID,
      orderedIds: [122n, 121n],
      expectedItemCount: 2,
    });
    expect(updates.slice(2)).toEqual([
      { id: 122n, sort_order: 1 },
      { id: 121n, sort_order: 2 },
    ]);

    transaction.choirSetlistPiece.update.mockClear();
    await expect(
      service(transaction).reorder({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        orderedIds: [121n],
        expectedItemCount: 2,
      }),
    ).rejects.toThrow(WorshipConflictError);
    expect(transaction.choirSetlistPiece.update).not.toHaveBeenCalled();
  });
});
