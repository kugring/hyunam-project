import { LineupStatus } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  WorshipSetlistConflictError,
  WorshipSetlistForbiddenError,
  WorshipSetlistInputError,
  WorshipSetlistNotFoundError,
} from '../setlists';
import { PraiseLineupService } from './praise-lineup.service';

const ACTOR_ID = 7n;
const PRAISE_ID = 21n;
const LINEUP_ID = 81n;
const OCCURRENCE_ID = 31n;
const SERVICE_DATE = new Date('2026-08-09T00:00:00.000Z');
const NOW = new Date('2026-08-05T09:10:11.012Z');

function storedLineup(overrides: Record<string, unknown> = {}) {
  return {
    id: LINEUP_ID,
    praise_id: PRAISE_ID,
    service_occurrence_id: null,
    service_date: SERVICE_DATE,
    status: LineupStatus.DRAFT,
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
    praise: { findFirst: jest.fn().mockResolvedValue({ id: PRAISE_ID }) },
    serviceOccurrence: { findFirst: jest.fn().mockResolvedValue({ id: OCCURRENCE_ID }) },
    praiseLineup: {
      findFirst: jest.fn().mockResolvedValue(storedLineup()),
      create: jest.fn().mockResolvedValue(storedLineup()),
      update: jest.fn().mockResolvedValue(storedLineup()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    praiseLineupAssignment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
}

function service(transaction: object): PraiseLineupService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PraiseLineupService(prisma);
}

describe('PraiseLineupService.create', () => {
  it('status 기본값은 DRAFT이고 서울 날짜로 정규화한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      praiseId: PRAISE_ID,
      serviceDate: new Date('2026-08-08T23:00:00.000Z'),
    });

    expect(transaction.praiseLineup.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          praise_id: PRAISE_ID,
          service_occurrence_id: null,
          service_date: new Date('2026-08-09T00:00:00.000Z'),
          status: LineupStatus.DRAFT,
          note: null,
          created_by_id: ACTOR_ID,
        },
      }),
    );
  });

  it('CONFIRMED로 바로 만들 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      praiseId: PRAISE_ID,
      serviceDate: SERVICE_DATE,
      status: LineupStatus.CONFIRMED,
    });

    expect(transaction.praiseLineup.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: LineupStatus.CONFIRMED }),
      }),
    );
  });

  it('알 수 없는 status를 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        serviceDate: SERVICE_DATE,
        status: 'PUBLISHED' as LineupStatus,
      }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });

  it('삭제된 찬양팀·ServiceOccurrence를 거절한다', async () => {
    const noPraise = transactionHarness();
    noPraise.praise.findFirst.mockResolvedValue(null);
    await expect(
      service(noPraise).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipSetlistNotFoundError);

    const noOccurrence = transactionHarness();
    noOccurrence.serviceOccurrence.findFirst.mockResolvedValue(null);
    await expect(
      service(noOccurrence).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        serviceDate: SERVICE_DATE,
        serviceOccurrenceId: OCCURRENCE_ID,
      }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });

  it('ORG_MANAGE 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        praiseId: PRAISE_ID,
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipSetlistForbiddenError);
  });
});

describe('PraiseLineupService.update', () => {
  it('DRAFT를 CONFIRMED로 확정한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      praiseLineupId: LINEUP_ID,
      status: LineupStatus.CONFIRMED,
    });

    expect(transaction.praiseLineup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: LineupStatus.CONFIRMED } }),
    );
  });

  it('CONFIRMED를 DRAFT로 되돌릴 수 있다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.findFirst.mockResolvedValue(
      storedLineup({ status: LineupStatus.CONFIRMED }),
    );

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      praiseLineupId: LINEUP_ID,
      status: LineupStatus.DRAFT,
    });

    expect(transaction.praiseLineup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: LineupStatus.DRAFT } }),
    );
  });

  it('note와 ServiceOccurrence를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      praiseLineupId: LINEUP_ID,
      note: null,
      serviceOccurrenceId: null,
    });

    expect(transaction.praiseLineup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { note: null, service_occurrence_id: null } }),
    );
    expect(transaction.serviceOccurrence.findFirst).not.toHaveBeenCalled();
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, praiseLineupId: LINEUP_ID }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });

  it('활성 편성이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        status: LineupStatus.CONFIRMED,
      }),
    ).rejects.toThrow(WorshipSetlistNotFoundError);
  });
});

describe('PraiseLineupService.archive와 restore', () => {
  it('보관은 배정을 건드리지 않는다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, praiseLineupId: LINEUP_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.praiseLineupAssignment.updateMany).not.toHaveBeenCalled();
  });

  it('CONFIRMED 편성도 보관할 수 있다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.findFirst.mockResolvedValue(
      storedLineup({ status: LineupStatus.CONFIRMED }),
    );

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, praiseLineupId: LINEUP_ID }, NOW),
    ).resolves.toBeDefined();
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, praiseLineupId: LINEUP_ID }, NOW),
    ).rejects.toThrow(WorshipSetlistConflictError);
  });

  it('복원도 같은 ORG_MANAGE scope를 쓴다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.findFirst.mockResolvedValue(storedLineup({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      praiseLineupId: LINEUP_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('권한이 없으면 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.findFirst.mockResolvedValue(storedLineup({ deleted_at: NOW }));
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, praiseLineupId: LINEUP_ID }),
    ).rejects.toThrow(WorshipSetlistForbiddenError);
  });
});
