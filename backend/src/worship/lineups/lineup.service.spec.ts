import { LineupStatus, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import {
  LineupConflictError,
  LineupForbiddenError,
  LineupInputError,
  LineupNotFoundError,
} from './lineup.errors';
import { LineupService } from './lineup.service';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    praise: { findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }) },
    lineup: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 101n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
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

describe('LineupService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('편성은 DRAFT로 시작한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWith(transaction);

    await expect(
      new LineupService(prisma, noGrant).create({ actorUserId: 11n, praiseId: 51n }),
    ).resolves.toEqual({ lineupId: 101n });

    expect(transaction.lineup.create.mock.calls[0][0].data).toEqual({
      praise_id: 51n,
      status: LineupStatus.DRAFT,
      note: null,
      created_by_id: 11n,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('예배 1개당 편성 1개다', async () => {
    const transaction = transactionHarness();
    transaction.lineup.findFirst.mockResolvedValueOnce({ id: 100n });

    await expect(
      new LineupService(prismaWith(transaction), noGrant).create({
        actorUserId: 11n,
        praiseId: 51n,
      }),
    ).rejects.toBeInstanceOf(LineupConflictError);
    expect(transaction.lineup.create).not.toHaveBeenCalled();
  });

  it('확정은 잠금이 아니라 CONFIRMED에서 DRAFT로 되돌릴 수 있다', async () => {
    const transaction = transactionHarness();
    transaction.lineup.findFirst.mockResolvedValueOnce({ praise: { worship_team_id: 31n } });

    await new LineupService(prismaWith(transaction), noGrant).update({
      actorUserId: 11n,
      lineupId: 101n,
      status: LineupStatus.DRAFT,
    });

    expect(transaction.lineup.updateMany.mock.calls[0][0].data.status).toBe(LineupStatus.DRAFT);
  });

  it('없는 예배에는 편성을 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.praise.findFirst.mockResolvedValueOnce(null);

    await expect(
      new LineupService(prismaWith(transaction), noGrant).create({
        actorUserId: 11n,
        praiseId: 51n,
      }),
    ).rejects.toBeInstanceOf(LineupNotFoundError);
  });

  it('인도자가 아니면 거부한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new LineupService(prismaWith(transaction, null), noGrant).create({
        actorUserId: 11n,
        praiseId: 51n,
      }),
    ).rejects.toBeInstanceOf(LineupForbiddenError);
  });

  it('지원하지 않는 상태와 빈 수정을 거부한다', async () => {
    const service = new LineupService(prismaWith(transactionHarness()), noGrant);

    await expect(
      service.update({ actorUserId: 11n, lineupId: 101n, status: 'LOCKED' as LineupStatus }),
    ).rejects.toBeInstanceOf(LineupInputError);
    await expect(service.update({ actorUserId: 11n, lineupId: 101n })).rejects.toBeInstanceOf(
      LineupInputError,
    );
  });

  it('보관은 배정을 건드리지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.lineup.findFirst.mockResolvedValueOnce({ praise: { worship_team_id: 31n } });

    await new LineupService(prismaWith(transaction), noGrant).archive(
      { actorUserId: 11n, lineupId: 101n },
      NOW,
    );

    expect(transaction.lineup.updateMany).toHaveBeenCalledWith({
      where: { id: 101n, deleted_at: null },
      data: { deleted_at: NOW },
    });
  });
});
