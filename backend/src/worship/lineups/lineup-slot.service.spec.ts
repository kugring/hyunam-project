import { AvailabilityStatus, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import { LineupSlotService } from './lineup-slot.service';
import {
  LineupConflictError,
  LineupForbiddenError,
  LineupNotFoundError,
} from './lineup.errors';

const NOW = new Date('2026-08-08T00:00:00.000Z');
/** 2026-08-10 11:00 KST = 02:00 UTC. 날짜만 뽑으면 2026-08-10이다. */
const SCHEDULED_AT = new Date('2026-08-10T02:00:00.000Z');

function transactionHarness() {
  return {
    lineup: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ praise: { worship_team_id: 31n, scheduled_at: SCHEDULED_AT } }),
    },
    sessionRole: { findFirst: jest.fn().mockResolvedValue({ id: 41n }) },
    user: { findFirst: jest.fn().mockResolvedValue({ id: 22n }) },
    lineupSlot: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 111n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    availability: { findFirst: jest.fn().mockResolvedValue(null) },
  };
}

function prismaWith(
  transaction: ReturnType<typeof transactionHarness>,
  leader: { id: bigint } | null = { id: 1n },
) {
  return {
    worshipTeamMember: { findFirst: jest.fn().mockResolvedValue(leader) },
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(transaction)),
  } as unknown as PrismaService;
}

const noGrant = {
  hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
} as unknown as PermissionGrantService;

describe('LineupSlotService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('사람 없이도 자리를 만든다 — 빈 자리 자체가 의미다', async () => {
    const transaction = transactionHarness();

    await expect(
      new LineupSlotService(prismaWith(transaction), noGrant).add({
        actorUserId: 11n,
        lineupId: 101n,
        sessionRoleId: 41n,
      }),
    ).resolves.toEqual({ lineupSlotId: 111n, warning: null });

    expect(transaction.lineupSlot.create.mock.calls[0][0].data.user_id).toBeNull();
    expect(transaction.user.findFirst).not.toHaveBeenCalled();
  });

  it('가용성이 UNAVAILABLE이어도 저장하고 경고만 돌려준다', async () => {
    const transaction = transactionHarness();
    transaction.availability.findFirst.mockResolvedValueOnce({
      status: AvailabilityStatus.UNAVAILABLE,
      note: '시험기간',
    });

    const result = await new LineupSlotService(prismaWith(transaction), noGrant).add({
      actorUserId: 11n,
      lineupId: 101n,
      sessionRoleId: 41n,
      userId: 22n,
    });

    // 저장은 됐다
    expect(transaction.lineupSlot.create).toHaveBeenCalled();
    expect(result.warning).toEqual({
      status: AvailabilityStatus.UNAVAILABLE,
      note: '시험기간',
    });
  });

  it('MAYBE도 경고 대상이다', async () => {
    const transaction = transactionHarness();
    transaction.availability.findFirst.mockResolvedValueOnce({
      status: AvailabilityStatus.MAYBE,
      note: null,
    });

    const result = await new LineupSlotService(prismaWith(transaction), noGrant).add({
      actorUserId: 11n,
      lineupId: 101n,
      sessionRoleId: 41n,
      userId: 22n,
    });

    expect(result.warning?.status).toBe(AvailabilityStatus.MAYBE);
  });

  it('AVAILABLE이거나 입력이 없으면 경고가 없다', async () => {
    const transaction = transactionHarness();
    transaction.availability.findFirst.mockResolvedValueOnce({
      status: AvailabilityStatus.AVAILABLE,
      note: null,
    });

    const result = await new LineupSlotService(prismaWith(transaction), noGrant).add({
      actorUserId: 11n,
      lineupId: 101n,
      sessionRoleId: 41n,
      userId: 22n,
    });

    expect(result.warning).toBeNull();
  });

  it('가용성 조회 날짜는 예배 시각의 Asia/Seoul 날짜다', async () => {
    const transaction = transactionHarness();

    await new LineupSlotService(prismaWith(transaction), noGrant).add({
      actorUserId: 11n,
      lineupId: 101n,
      sessionRoleId: 41n,
      userId: 22n,
    });

    expect(transaction.availability.findFirst.mock.calls[0][0].where.target_date).toEqual(
      new Date('2026-08-10T00:00:00.000Z'),
    );
  });

  it('팀 소속이 아니어도 활성 User면 배정한다 — 객원 허용', async () => {
    const transaction = transactionHarness();

    await new LineupSlotService(prismaWith(transaction), noGrant).add({
      actorUserId: 11n,
      lineupId: 101n,
      sessionRoleId: 41n,
      userId: 22n,
    });

    // WorshipTeamMember 소속 검사를 하지 않는다
    expect(transaction.user.findFirst.mock.calls[0][0].where).toEqual({
      id: 22n,
      deleted_at: null,
    });
    expect(transaction.lineupSlot.create).toHaveBeenCalled();
  });

  it('같은 역할에 같은 사람을 두 번 넣지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.lineupSlot.findFirst.mockResolvedValueOnce({ id: 110n });

    await expect(
      new LineupSlotService(prismaWith(transaction), noGrant).add({
        actorUserId: 11n,
        lineupId: 101n,
        sessionRoleId: 41n,
        userId: 22n,
      }),
    ).rejects.toBeInstanceOf(LineupConflictError);
    expect(transaction.lineupSlot.create).not.toHaveBeenCalled();
  });

  it('다른 팀의 세션 역할은 쓰지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.sessionRole.findFirst.mockResolvedValueOnce(null);

    await expect(
      new LineupSlotService(prismaWith(transaction), noGrant).add({
        actorUserId: 11n,
        lineupId: 101n,
        sessionRoleId: 41n,
      }),
    ).rejects.toBeInstanceOf(LineupNotFoundError);
    expect(transaction.sessionRole.findFirst.mock.calls[0][0].where.worship_team_id).toBe(31n);
  });

  it('인도자가 아니면 거부한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new LineupSlotService(prismaWith(transaction, null), noGrant).add({
        actorUserId: 11n,
        lineupId: 101n,
        sessionRoleId: 41n,
      }),
    ).rejects.toBeInstanceOf(LineupForbiddenError);
  });

  it('userId를 null로 주면 다시 미정으로 되돌린다', async () => {
    const transaction = transactionHarness();
    transaction.lineupSlot.findFirst.mockResolvedValueOnce({ session_role_id: 41n });
    const prisma = prismaWith(transaction);

    const result = await new LineupSlotService(prisma, noGrant).assign({
      actorUserId: 11n,
      lineupId: 101n,
      lineupSlotId: 111n,
      userId: null,
    });

    expect(transaction.lineupSlot.updateMany.mock.calls[0][0].data.user_id).toBeNull();
    expect(result.warning).toBeNull();
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('없는 자리 삭제는 404다', async () => {
    const transaction = transactionHarness();
    transaction.lineupSlot.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      new LineupSlotService(prismaWith(transaction), noGrant).remove(
        { actorUserId: 11n, lineupId: 101n, lineupSlotId: 111n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(LineupNotFoundError);
  });
});
