import { Prisma, TeamType } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { PraiseForbiddenError, PraiseInputError, PraiseNotFoundError } from './praise.errors';
import { PraiseService } from './praise.service';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    worshipTeam: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    praise: {
      findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }),
      create: jest.fn().mockResolvedValue({ id: 51n }),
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

function positions(level: number | null) {
  return {
    currentPosition: jest
      .fn()
      .mockResolvedValue(level === null ? null : { authorityLevel: level }),
  } as unknown as PositionLevelService;
}

describe('PraiseService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('예배를 Serializable transaction에서 만들고 작성자를 남긴다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWith(transaction);
    const scheduledAt = new Date('2026-08-10T02:00:00.000Z');

    await expect(
      new PraiseService(prisma, noGrant, positions(10)).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        title: '  주일 3부  ',
        scheduledAt,
      }),
    ).resolves.toEqual({ praiseId: 51n });

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.praise.create).toHaveBeenCalledWith({
      data: {
        worship_team_id: 31n,
        title: '주일 3부',
        scheduled_at: scheduledAt,
        created_by_id: 11n,
      },
      select: { id: true },
    });
  });

  it('WORSHIP 유형이 아닌 Team에는 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.worshipTeam.findFirst.mockResolvedValueOnce(null);

    await expect(
      new PraiseService(prismaWith(transaction), noGrant, positions(10)).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        title: '주일 3부',
        scheduledAt: NOW,
      }),
    ).rejects.toBeInstanceOf(PraiseNotFoundError);
    expect(transaction.worshipTeam.findFirst.mock.calls[0][0].where.team.team_type).toBe(
      TeamType.WORSHIP,
    );
  });

  it('인도자가 아니면 날짜·시각을 못 고친다', async () => {
    const transaction = transactionHarness();

    await expect(
      new PraiseService(prismaWith(transaction, null), noGrant, positions(90)).update({
        actorUserId: 11n,
        praiseId: 51n,
        title: '새 제목',
      }),
    ).rejects.toBeInstanceOf(PraiseForbiddenError);
    expect(transaction.praise.updateMany).not.toHaveBeenCalled();
  });

  it('직책 레벨 90+는 인도자가 아니어도 주제·말씀을 넣는다', async () => {
    const transaction = transactionHarness();

    await new PraiseService(prismaWith(transaction, null), noGrant, positions(90)).setWord(
      { actorUserId: 11n, praiseId: 51n, theme: '은혜', scriptureReference: '롬 5:8' },
      NOW,
    );

    expect(transaction.praise.updateMany).toHaveBeenCalledWith({
      where: { id: 51n, deleted_at: null },
      data: {
        theme: '은혜',
        scripture_reference: '롬 5:8',
        word_set_by_user_id: 11n,
        word_set_at: NOW,
      },
    });
  });

  it('인도자는 레벨이 낮아도 주제·말씀을 고친다', async () => {
    const transaction = transactionHarness();

    await new PraiseService(prismaWith(transaction), noGrant, positions(10)).setWord(
      { actorUserId: 11n, praiseId: 51n, theme: '소망' },
      NOW,
    );

    expect(transaction.praise.updateMany).toHaveBeenCalled();
  });

  it('인도자도 레벨 90+도 아니면 주제·말씀을 거부한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new PraiseService(prismaWith(transaction, null), noGrant, positions(80)).setWord(
        { actorUserId: 11n, praiseId: 51n, theme: '은혜' },
        NOW,
      ),
    ).rejects.toBeInstanceOf(PraiseForbiddenError);
    expect(transaction.praise.updateMany).not.toHaveBeenCalled();
  });

  it('빈 문자열 주제는 null로 지운다', async () => {
    const transaction = transactionHarness();

    await new PraiseService(prismaWith(transaction), noGrant, positions(10)).setWord(
      { actorUserId: 11n, praiseId: 51n, theme: '   ' },
      NOW,
    );

    expect(transaction.praise.updateMany.mock.calls[0][0].data.theme).toBeNull();
  });

  it('수정할 필드가 없으면 거부한다', async () => {
    const service = new PraiseService(prismaWith(transactionHarness()), noGrant, positions(10));

    await expect(service.update({ actorUserId: 11n, praiseId: 51n })).rejects.toBeInstanceOf(
      PraiseInputError,
    );
    await expect(
      service.setWord({ actorUserId: 11n, praiseId: 51n }, NOW),
    ).rejects.toBeInstanceOf(PraiseInputError);
  });

  it('올바르지 않은 시각을 거부한다', async () => {
    await expect(
      new PraiseService(prismaWith(transactionHarness()), noGrant, positions(10)).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        title: '주일 3부',
        scheduledAt: new Date('nope'),
      }),
    ).rejects.toBeInstanceOf(PraiseInputError);
  });

  it('보관은 행을 지우지 않고 deleted_at을 설정한다', async () => {
    const transaction = transactionHarness();

    await new PraiseService(prismaWith(transaction), noGrant, positions(10)).archive(
      { actorUserId: 11n, praiseId: 51n },
      NOW,
    );

    expect(transaction.praise.updateMany).toHaveBeenCalledWith({
      where: { id: 51n, deleted_at: null },
      data: { deleted_at: NOW },
    });
  });

  it('복원은 팀이 살아 있어야 한다', async () => {
    const transaction = transactionHarness();
    transaction.worshipTeam.findFirst.mockResolvedValueOnce(null);

    await expect(
      new PraiseService(prismaWith(transaction), noGrant, positions(10)).restore({
        actorUserId: 11n,
        praiseId: 51n,
      }),
    ).rejects.toBeInstanceOf(PraiseNotFoundError);
    expect(transaction.praise.updateMany).not.toHaveBeenCalled();
  });
});
