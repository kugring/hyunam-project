import { LineupStatus, PermissionScopeType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipForbiddenError,
  WorshipInputError,
  WorshipNotFoundError,
} from '../shared';
import { ChoirLineupService } from './choir-lineup.service';

const ACTOR_ID = 7n;
const CHOIR_ID = 22n;
const LINEUP_ID = 131n;
const OCCURRENCE_ID = 31n;
const SERVICE_DATE = new Date('2026-08-09T00:00:00.000Z');
const NOW = new Date('2026-08-05T09:10:11.012Z');

function storedLineup(overrides: Record<string, unknown> = {}) {
  return {
    id: LINEUP_ID,
    choir_id: CHOIR_ID,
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
    choir: { findFirst: jest.fn().mockResolvedValue({ id: CHOIR_ID }) },
    serviceOccurrence: { findFirst: jest.fn().mockResolvedValue({ id: OCCURRENCE_ID }) },
    choirLineup: {
      findFirst: jest.fn().mockResolvedValue(storedLineup()),
      create: jest.fn().mockResolvedValue(storedLineup()),
      update: jest.fn().mockResolvedValue(storedLineup()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    choirLineupAssignment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
}

function service(transaction: object): ChoirLineupService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new ChoirLineupService(prisma);
}

describe('ChoirLineupService.create', () => {
  it('CHOIR scope 권한으로 만들고 status 기본값은 DRAFT다', async () => {
    const transaction = transactionHarness();

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      choirId: CHOIR_ID,
      serviceDate: new Date('2026-08-08T23:00:00.000Z'),
    });

    expect(transaction.choirLineup.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          choir_id: CHOIR_ID,
          service_occurrence_id: null,
          service_date: new Date('2026-08-09T00:00:00.000Z'),
          status: LineupStatus.DRAFT,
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

  it('알 수 없는 status를 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        choirId: CHOIR_ID,
        serviceDate: SERVICE_DATE,
        status: 'PUBLISHED' as LineupStatus,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('삭제된 성가대·ServiceOccurrence를 거절한다', async () => {
    const noChoir = transactionHarness();
    noChoir.choir.findFirst.mockResolvedValue(null);
    await expect(
      service(noChoir).create({
        actorUserId: ACTOR_ID,
        choirId: CHOIR_ID,
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipNotFoundError);

    const noOccurrence = transactionHarness();
    noOccurrence.serviceOccurrence.findFirst.mockResolvedValue(null);
    await expect(
      service(noOccurrence).create({
        actorUserId: ACTOR_ID,
        choirId: CHOIR_ID,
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
        serviceDate: SERVICE_DATE,
      }),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});

describe('ChoirLineupService.update', () => {
  it('DRAFT와 CONFIRMED를 양방향으로 오갈 수 있다', async () => {
    const toConfirmed = transactionHarness();
    await service(toConfirmed).update({
      actorUserId: ACTOR_ID,
      choirLineupId: LINEUP_ID,
      status: LineupStatus.CONFIRMED,
    });
    expect(toConfirmed.choirLineup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: LineupStatus.CONFIRMED } }),
    );

    const toDraft = transactionHarness();
    toDraft.choirLineup.findFirst.mockResolvedValue(
      storedLineup({ status: LineupStatus.CONFIRMED }),
    );
    await service(toDraft).update({
      actorUserId: ACTOR_ID,
      choirLineupId: LINEUP_ID,
      status: LineupStatus.DRAFT,
    });
    expect(toDraft.choirLineup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: LineupStatus.DRAFT } }),
    );
  });

  it('note와 ServiceOccurrence를 null로 지울 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      choirLineupId: LINEUP_ID,
      note: null,
      serviceOccurrenceId: null,
    });

    expect(transaction.choirLineup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { note: null, service_occurrence_id: null } }),
    );
    expect(transaction.serviceOccurrence.findFirst).not.toHaveBeenCalled();
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, choirLineupId: LINEUP_ID }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('활성 편성이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineup.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        status: LineupStatus.CONFIRMED,
      }),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});

describe('ChoirLineupService.archive와 restore', () => {
  it('보관은 배정을 건드리지 않는다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, choirLineupId: LINEUP_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.choirLineupAssignment.updateMany).not.toHaveBeenCalled();
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineup.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, choirLineupId: LINEUP_ID }, NOW),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('보관된 편성을 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineup.findFirst.mockResolvedValue(storedLineup({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      choirLineupId: LINEUP_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('권한이 없으면 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineup.findFirst.mockResolvedValue(storedLineup({ deleted_at: NOW }));
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, choirLineupId: LINEUP_ID }),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});
