import { ChoirVoicePart, LineupStatus } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipForbiddenError,
  WorshipInputError,
  WorshipNotFoundError,
} from '../shared';
import { ChoirLineupAssignmentService } from './choir-lineup-assignment.service';

const ACTOR_ID = 7n;
const MEMBER_ID = 9n;
const CHOIR_ID = 22n;
const LINEUP_ID = 131n;
const ASSIGNMENT_ID = 141n;
const NOW = new Date('2026-08-05T09:10:11.012Z');

function storedLineup(overrides: Record<string, unknown> = {}) {
  return {
    id: LINEUP_ID,
    choir_id: CHOIR_ID,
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
    choir_lineup_id: LINEUP_ID,
    user_id: MEMBER_ID,
    voice_part: ChoirVoicePart.SOPRANO,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    choirLineup: { findFirst: jest.fn().mockResolvedValue(storedLineup()) },
    choirLineupAssignment: {
      findFirst: jest.fn().mockResolvedValue(storedAssignment()),
      create: jest.fn().mockResolvedValue(storedAssignment()),
      update: jest.fn().mockResolvedValue(storedAssignment()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function uniqueViolation() {
  return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
}

function service(transaction: object): ChoirLineupAssignmentService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new ChoirLineupAssignmentService(prisma);
}

describe('ChoirLineupAssignmentService.add', () => {
  it('성부 enum으로 배정한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      choirLineupId: LINEUP_ID,
      userId: MEMBER_ID,
      voicePart: ChoirVoicePart.SOPRANO,
    });

    expect(transaction.choirLineupAssignment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          choir_lineup_id: LINEUP_ID,
          user_id: MEMBER_ID,
          voice_part: ChoirVoicePart.SOPRANO,
        },
      }),
    );
  });

  it('지휘·반주 성부도 배정할 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      choirLineupId: LINEUP_ID,
      userId: MEMBER_ID,
      voicePart: ChoirVoicePart.ACCOMPANIST,
    });

    expect(transaction.choirLineupAssignment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ voice_part: ChoirVoicePart.ACCOMPANIST }),
      }),
    );
  });

  it('enum 밖의 성부를 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        voicePart: 'MEZZO' as ChoirVoicePart,
      }),
    ).rejects.toThrow(WorshipInputError);
    expect(transaction.choirLineupAssignment.create).not.toHaveBeenCalled();
  });

  it('같은 사람과 성부의 중복 배정은 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineupAssignment.create.mockRejectedValue(uniqueViolation());

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        voicePart: ChoirVoicePart.SOPRANO,
      }),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('사전 조회 없이 DB 제약에 맡긴다', async () => {
    const transaction = transactionHarness();

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      choirLineupId: LINEUP_ID,
      userId: MEMBER_ID,
      voicePart: ChoirVoicePart.SOPRANO,
    });

    // 사전 조회는 경쟁 구간을 남긴다. DB가 유일한 진실이다.
    expect(transaction.choirLineupAssignment.findFirst).not.toHaveBeenCalled();
    expect(transaction.choirLineupAssignment.create).toHaveBeenCalled();
  });

  it('유일 제약이 아닌 오류는 그대로 올린다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineupAssignment.create.mockRejectedValue(new Error('connection lost'));

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        voicePart: ChoirVoicePart.SOPRANO,
      }),
    ).rejects.toThrow('connection lost');
  });

  it('CONFIRMED 편성에도 배정할 수 있다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineup.findFirst.mockResolvedValue(
      storedLineup({ status: LineupStatus.CONFIRMED }),
    );

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        voicePart: ChoirVoicePart.BASS,
      }),
    ).resolves.toBeDefined();
  });

  it('보관된 편성에는 배정할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineup.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        voicePart: ChoirVoicePart.ALTO,
      }),
    ).rejects.toThrow(WorshipNotFoundError);
  });

  it('삭제된 User는 배정하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValueOnce({ id: ACTOR_ID }).mockResolvedValueOnce(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        voicePart: ChoirVoicePart.TENOR,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('ORG_MANAGE 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        choirLineupId: LINEUP_ID,
        userId: MEMBER_ID,
        voicePart: ChoirVoicePart.SOPRANO,
      }),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});

describe('ChoirLineupAssignmentService.update', () => {
  it('성부를 바꾼다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      assignmentId: ASSIGNMENT_ID,
      voicePart: ChoirVoicePart.ALTO,
    });

    expect(transaction.choirLineupAssignment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { voice_part: ChoirVoicePart.ALTO } }),
    );
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('활성 배정이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineupAssignment.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({
        actorUserId: ACTOR_ID,
        assignmentId: ASSIGNMENT_ID,
        voicePart: ChoirVoicePart.BASS,
      }),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});

describe('ChoirLineupAssignmentService.archive와 restore', () => {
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
    transaction.choirLineupAssignment.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID }, NOW),
    ).rejects.toThrow(WorshipConflictError);
  });

  it('보관된 배정을 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineupAssignment.findFirst.mockResolvedValue(
      storedAssignment({ deleted_at: NOW }),
    );

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      assignmentId: ASSIGNMENT_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('보관된 편성의 배정은 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.choirLineupAssignment.findFirst.mockResolvedValue(
      storedAssignment({ deleted_at: NOW }),
    );
    transaction.choirLineup.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, assignmentId: ASSIGNMENT_ID }),
    ).rejects.toThrow(WorshipNotFoundError);
  });
});
