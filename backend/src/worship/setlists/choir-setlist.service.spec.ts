import { PermissionScopeType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipForbiddenError,
  WorshipInputError,
  WorshipNotFoundError,
} from '../shared';
import { ChoirSetlistService } from './choir-setlist.service';

const ACTOR_ID = 7n;
const CHOIR_ID = 22n;
const SETLIST_ID = 111n;
const OCCURRENCE_ID = 31n;
const SERVICE_DATE = new Date('2026-08-09T00:00:00.000Z');
const NOW = new Date('2026-08-05T09:10:11.012Z');

function storedSetlist(overrides: Record<string, unknown> = {}) {
  return {
    id: SETLIST_ID,
    choir_id: CHOIR_ID,
    service_occurrence_id: null,
    title: '8월 둘째 주 찬양',
    service_date: SERVICE_DATE,
    note: null,
    created_by_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    choir: { findFirst: jest.fn().mockResolvedValue({ id: CHOIR_ID }) },
    serviceOccurrence: { findFirst: jest.fn().mockResolvedValue({ id: OCCURRENCE_ID }) },
    choirSetlist: {
      findFirst: jest.fn().mockResolvedValue(storedSetlist()),
      create: jest.fn().mockResolvedValue(storedSetlist()),
      update: jest.fn().mockResolvedValue(storedSetlist()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    choirSetlistPiece: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
}

function service(transaction: object): ChoirSetlistService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new ChoirSetlistService(prisma);
}

describe('ChoirSetlistService.create', () => {
  it('CHOIR scope 권한으로 콘티를 만들고 서울 날짜로 정규화한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      choirId: CHOIR_ID,
      title: '  8월 둘째 주 찬양  ',
      serviceDate: new Date('2026-08-08T23:00:00.000Z'),
    });

    expect(transaction.choirSetlist.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          choir_id: CHOIR_ID,
          service_occurrence_id: null,
          title: '8월 둘째 주 찬양',
          service_date: new Date('2026-08-09T00:00:00.000Z'),
          note: null,
          created_by_id: ACTOR_ID,
        },
      }),
    );
    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
            { scope_type: PermissionScopeType.CHOIR, scope_id: CHOIR_ID },
          ],
        }),
      }),
    );
  });

  it('삭제된 성가대에는 콘티를 만들 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.choir.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        choirId: CHOIR_ID,
        title: '찬양',
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipNotFoundError);
  });

  it('삭제된 ServiceOccurrence는 연결하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.serviceOccurrence.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        choirId: CHOIR_ID,
        title: '찬양',
        serviceDate: SERVICE_DATE,
        serviceOccurrenceId: OCCURRENCE_ID,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('ORG_MANAGE 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        choirId: CHOIR_ID,
        title: '찬양',
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipForbiddenError);
  });

  it('제목을 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        choirId: CHOIR_ID,
        title: '  ',
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('ChoirSetlistService.update', () => {
  it('note와 ServiceOccurrence를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      choirSetlistId: SETLIST_ID,
      note: null,
      serviceOccurrenceId: null,
    });

    expect(transaction.choirSetlist.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { note: null, service_occurrence_id: null } }),
    );
    expect(transaction.serviceOccurrence.findFirst).not.toHaveBeenCalled();
  });

  it('콘티가 속한 성가대 scope로 권한을 판정한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      choirSetlistId: SETLIST_ID,
      title: '수정',
    });

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({
              scope_type: PermissionScopeType.CHOIR,
              scope_id: CHOIR_ID,
            }),
          ]),
        }),
      }),
    );
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, choirSetlistId: SETLIST_ID }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('활성 콘티가 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        choirSetlistId: SETLIST_ID,
        title: '수정',
      }),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});

describe('ChoirSetlistService.archive와 restore', () => {
  it('보관은 곡목을 건드리지 않는다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, choirSetlistId: SETLIST_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.choirSetlistPiece.updateMany).not.toHaveBeenCalled();
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, choirSetlistId: SETLIST_ID }, NOW),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('복원도 같은 CHOIR scope를 쓴다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.findFirst.mockResolvedValue(storedSetlist({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      choirSetlistId: SETLIST_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('권한이 없으면 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.choirSetlist.findFirst.mockResolvedValue(storedSetlist({ deleted_at: NOW }));
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, choirSetlistId: SETLIST_ID }),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});
