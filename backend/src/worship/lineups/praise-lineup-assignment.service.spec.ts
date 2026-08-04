import { LineupStatus } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  WorshipSetlistConflictError,
  WorshipSetlistForbiddenError,
  WorshipSetlistInputError,
  WorshipSetlistNotFoundError,
} from '../setlists';
import { PraiseLineupAssignmentService } from './praise-lineup-assignment.service';

const ACTOR_ID = 7n;
const MEMBER_ID = 9n;
const PRAISE_ID = 21n;
const LINEUP_ID = 81n;
const ASSIGNMENT_ID = 91n;
const NOW = new Date('2026-08-05T09:10:11.012Z');

function storedLineup(overrides: Record<string, unknown> = {}) {
  return {
    id: LINEUP_ID,
    praise_id: PRAISE_ID,
    service_occurrence_id: null,
    service_date: new Date('2026-08-09T00:00:00.000Z'),
    status: LineupStatus.DRAFT,
    note: null,
    created_by_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function storedAssignment(overrides: Record<string, unknown> = {}) {
  return {
    id: ASSIGNMENT_ID,
    praise_lineup_id: LINEUP_ID,
    user_id: MEMBER_ID,
    part: '건반',
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 101n }) },
    praiseLineup: { findFirst: jest.fn().mockResolvedValue(storedLineup()) },
    praiseLineupAssignment: {
      findFirst: jest.fn().mockResolvedValue(storedAssignment()),
      create: jest.fn().mockResolvedValue(storedAssignment()),
      update: jest.fn().mockResolvedValue(storedAssignment()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): PraiseLineupAssignmentService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PraiseLineupAssignmentService(prisma);
}

function uniqueViolation() {
  return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
}

describe('PraiseLineupAssignmentService.add', () => {
  it('활성 편성에 참여자를 배정한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      praiseLineupId: LINEUP_ID,
      userId: MEMBER_ID,
      part: '  건반  ',
    });

    expect(transaction.praiseLineupAssignment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { praise_lineup_id: LINEUP_ID, user_id: MEMBER_ID, part: '건반' },
      }),
    );
  });

  it('PraiseMember 소속을 요구하지 않는다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      praiseLineupId: LINEUP_ID,
      userId: MEMBER_ID,
      part: '객원 드럼',
    });

    expect(transaction.praiseLineupAssignment.create).toHaveBeenCalled();
    expect(transaction).not.toHaveProperty('praiseMember');
  });

  it('CONFIRMED 편성에도 배정할 수 있다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.findFirst.mockResolvedValue(
      storedLineup({ status: LineupStatus.CONFIRMED }),
    );

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '건반',
      }),
    ).resolves.toBeDefined();
  });

  it('보관된 편성에는 배정할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineup.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '건반',
      }),
    ).rejects.toThrow(WorshipSetlistNotFoundError);
    expect(transaction.praiseLineupAssignment.create).not.toHaveBeenCalled();
  });

  it('삭제된 User는 배정하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst
      .mockResolvedValueOnce({ id: ACTOR_ID })
      .mockResolvedValueOnce(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '건반',
      }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });

  it('같은 사람·파트 중복 배정은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.create.mockRejectedValue(uniqueViolation());

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '건반',
      }),
    ).rejects.toThrow(WorshipSetlistConflictError);
  });

  it('유일 제약이 아닌 오류는 그대로 올린다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.create.mockRejectedValue(new Error('connection lost'));

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '건반',
      }),
    ).rejects.toThrow('connection lost');
  });

  it('part를 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '   ',
      }),
    ).rejects.toThrow(WorshipSetlistInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '가'.repeat(81),
      }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });

  it('ORG_MANAGE 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        praiseLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        part: '건반',
      }),
    ).rejects.toThrow(WorshipSetlistForbiddenError);
  });
});

describe('PraiseLineupAssignmentService.update', () => {
  it('파트를 바꾼다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      assignmentId: ASSIGNMENT_ID,
      part: '어쿠스틱 기타',
    });

    expect(transaction.praiseLineupAssignment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { part: '어쿠스틱 기타' } }),
    );
  });

  it('파트 변경이 기존 배정과 겹치면 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.update.mockRejectedValue(uniqueViolation());

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        assignmentId: ASSIGNMENT_ID,
        part: '건반',
      }),
    ).rejects.toThrow(WorshipSetlistConflictError);
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID }),
    ).rejects.toThrow(WorshipSetlistInputError);
  });

  it('활성 배정이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        assignmentId: ASSIGNMENT_ID,
        part: '건반',
      }),
    ).rejects.toThrow(WorshipSetlistNotFoundError);
  });
});

describe('PraiseLineupAssignmentService.archive와 restore', () => {
  it('배정을 보관한다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID }, NOW),
    ).rejects.toThrow(WorshipSetlistConflictError);
  });

  it('보관된 배정을 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.findFirst.mockResolvedValue(
      storedAssignment({ deleted_at: NOW }),
    );

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      assignmentId: ASSIGNMENT_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('보관 사이에 같은 조합이 다시 배정됐으면 복원이 충돌한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.findFirst.mockResolvedValue(
      storedAssignment({ deleted_at: NOW }),
    );
    transaction.praiseLineupAssignment.updateMany.mockRejectedValue(uniqueViolation());

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID }),
    ).rejects.toThrow(WorshipSetlistConflictError);
  });

  it('보관된 편성의 배정은 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseLineupAssignment.findFirst.mockResolvedValue(
      storedAssignment({ deleted_at: NOW }),
    );
    transaction.praiseLineup.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID }),
    ).rejects.toThrow(WorshipSetlistNotFoundError);
  });
});
