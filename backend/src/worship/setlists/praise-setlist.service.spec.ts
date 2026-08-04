import type { PrismaService } from '@/common/database';

import { PraiseSetlistService } from './praise-setlist.service';
import {
  WorshipSetlistConflictError,
  WorshipSetlistForbiddenError,
  WorshipSetlistInputError,
  WorshipSetlistNotFoundError,
} from './worship-setlist.errors';

const ACTOR_ID = 7n;
const PRAISE_ID = 21n;
const SETLIST_ID = 61n;
const OCCURRENCE_ID = 31n;
const SERVICE_DATE = new Date('2026-08-09T00:00:00.000Z');
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedSetlist(overrides: Record<string, unknown> = {}) {
  return {
    id: SETLIST_ID,
    praise_id: PRAISE_ID,
    service_occurrence_id: null,
    title: '8월 둘째 주 콘티',
    service_date: SERVICE_DATE,
    scripture_reference: null,
    theme: null,
    leader_note: null,
    created_by_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    praise: { findFirst: jest.fn().mockResolvedValue({ id: PRAISE_ID }) },
    serviceOccurrence: { findFirst: jest.fn().mockResolvedValue({ id: OCCURRENCE_ID }) },
    praiseSetlist: {
      findFirst: jest.fn().mockResolvedValue(storedSetlist()),
      create: jest.fn().mockResolvedValue(storedSetlist()),
      update: jest.fn().mockResolvedValue(storedSetlist()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    praiseSetlistItem: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
}

function service(transaction: object): PraiseSetlistService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PraiseSetlistService(prisma);
}

describe('PraiseSetlistService.create', () => {
  it('ORG_MANAGE 권한이 있으면 콘티를 만들고 서울 날짜로 정규화한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      praiseId: PRAISE_ID,
      title: '  8월 둘째 주 콘티  ',
      serviceDate: new Date('2026-08-08T23:00:00.000Z'),
    });

    expect(transaction.praiseSetlist.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          praise_id: PRAISE_ID,
          service_occurrence_id: null,
          title: '8월 둘째 주 콘티',
          service_date: new Date('2026-08-09T00:00:00.000Z'),
          scripture_reference: null,
          theme: null,
          leader_note: null,
          created_by_id: ACTOR_ID,
        },
      }),
    );
  });

  it('service_occurrence가 null이면 조회하지 않는다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      praiseId: PRAISE_ID,
      title: '콘티',
      serviceDate: SERVICE_DATE,
    });

    expect(transaction.serviceOccurrence.findFirst).not.toHaveBeenCalled();
  });

  it('삭제된 ServiceOccurrence는 연결하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.serviceOccurrence.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        title: '콘티',
        serviceDate: SERVICE_DATE,
        serviceOccurrenceId: OCCURRENCE_ID,
      }),
    ).rejects.toThrow(WorshipSetlistInputError);
    expect(transaction.praiseSetlist.create).not.toHaveBeenCalled();
  });

  it('삭제된 찬양팀에는 콘티를 만들 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.praise.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        title: '콘티',
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipSetlistNotFoundError);
  });

  it('ORG_MANAGE 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        title: '콘티',
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipSetlistForbiddenError);
  });

  it('제목을 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        title: '  ',
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });
});

describe('PraiseSetlistService.update', () => {
  it('선택 필드를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      praiseSetlistId: SETLIST_ID,
      theme: null,
      serviceOccurrenceId: null,
    });

    expect(transaction.praiseSetlist.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { theme: null, service_occurrence_id: null } }),
    );
    expect(transaction.serviceOccurrence.findFirst).not.toHaveBeenCalled();
  });

  it('콘티가 속한 찬양팀 scope로 권한을 판정한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      praiseSetlistId: SETLIST_ID,
      title: '수정',
    });

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ scope_id: PRAISE_ID }),
          ]),
        }),
      }),
    );
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, praiseSetlistId: SETLIST_ID }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });

  it('활성 콘티가 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        praiseSetlistId: SETLIST_ID,
        title: '수정',
      }),
    ).rejects.toThrow(WorshipSetlistNotFoundError);
  });
});

describe('PraiseSetlistService.archive와 restore', () => {
  it('보관은 곡을 건드리지 않는다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, praiseSetlistId: SETLIST_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.praiseSetlistItem.updateMany).not.toHaveBeenCalled();
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, praiseSetlistId: SETLIST_ID }, NOW),
    ).rejects.toThrow(WorshipSetlistConflictError);
  });

  it('복원도 같은 ORG_MANAGE scope를 쓴다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(storedSetlist({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      praiseSetlistId: SETLIST_ID,
    });

    expect(restored.deletedAt).toBeNull();
    expect(transaction.praiseSetlist.updateMany).toHaveBeenCalledWith({
      where: { id: SETLIST_ID, deleted_at: { not: null } },
      data: { deleted_at: null },
    });
  });

  it('권한이 없으면 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseSetlist.findFirst.mockResolvedValue(storedSetlist({ deleted_at: NOW }));
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, praiseSetlistId: SETLIST_ID }),
    ).rejects.toThrow(WorshipSetlistForbiddenError);
  });
});
