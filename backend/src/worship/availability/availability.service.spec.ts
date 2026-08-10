import { AvailabilityStatus, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  AvailabilityForbiddenError,
  AvailabilityInputError,
  AvailabilityNotFoundError,
} from './availability.errors';
import { AvailabilityService } from './availability.service';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    worshipTeamMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    availability: {
      updateMany: jest.fn().mockResolvedValue({ count: 3 }),
      create: jest.fn().mockResolvedValue({ id: 121n }),
    },
  };
}

function prismaWith(transaction: ReturnType<typeof transactionHarness>) {
  return {
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(transaction)),
  } as unknown as PrismaService;
}

const base = { actorUserId: 22n, worshipTeamId: 31n, userId: 22n, year: 2026, month: 8 };

describe('AvailabilityService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('본인이 아니면 인도자라도 대신 쓰지 못한다', async () => {
    const transaction = transactionHarness();

    await expect(
      new AvailabilityService(prismaWith(transaction)).replaceMonth(
        { ...base, actorUserId: 11n, entries: [] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(AvailabilityForbiddenError);
    expect(transaction.availability.create).not.toHaveBeenCalled();
  });

  it('그 달 기존 입력을 먼저 접고 새로 쓴다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWith(transaction);

    const result = await new AvailabilityService(prisma).replaceMonth(
      {
        ...base,
        entries: [
          { date: '2026-08-10', status: AvailabilityStatus.AVAILABLE },
          { date: '2026-08-17', status: AvailabilityStatus.MAYBE, note: ' 시험기간 ' },
        ],
      },
      NOW,
    );

    expect(result).toEqual({ replaced: 2 });
    // 접기가 먼저다 — 활성 유일이 (팀, 사람, 날짜)라 순서를 바꾸면 충돌한다
    expect(transaction.availability.updateMany).toHaveBeenCalledWith({
      where: {
        worship_team_id: 31n,
        user_id: 22n,
        target_date: {
          gte: new Date('2026-08-01T00:00:00.000Z'),
          lt: new Date('2026-09-01T00:00:00.000Z'),
        },
        deleted_at: null,
      },
      data: { deleted_at: NOW },
    });
    expect(transaction.availability.create).toHaveBeenCalledTimes(2);
    expect(transaction.availability.create.mock.calls[1][0].data).toEqual({
      worship_team_id: 31n,
      user_id: 22n,
      target_date: new Date('2026-08-17T00:00:00.000Z'),
      status: AvailabilityStatus.MAYBE,
      note: '시험기간',
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('빈 배열은 그 달을 통째로 비운다', async () => {
    const transaction = transactionHarness();

    const result = await new AvailabilityService(prismaWith(transaction)).replaceMonth(
      { ...base, entries: [] },
      NOW,
    );

    expect(result).toEqual({ replaced: 0 });
    expect(transaction.availability.updateMany).toHaveBeenCalled();
    expect(transaction.availability.create).not.toHaveBeenCalled();
  });

  it('12월 범위는 다음 해 1월로 넘어간다', async () => {
    const transaction = transactionHarness();

    await new AvailabilityService(prismaWith(transaction)).replaceMonth(
      { ...base, year: 2026, month: 12, entries: [] },
      NOW,
    );

    expect(transaction.availability.updateMany.mock.calls[0][0].where.target_date).toEqual({
      gte: new Date('2026-12-01T00:00:00.000Z'),
      lt: new Date('2027-01-01T00:00:00.000Z'),
    });
  });

  it('요청한 달 밖의 날짜를 거부한다', async () => {
    await expect(
      new AvailabilityService(prismaWith(transactionHarness())).replaceMonth(
        { ...base, entries: [{ date: '2026-09-01', status: AvailabilityStatus.AVAILABLE }] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(AvailabilityInputError);
  });

  it('중복 날짜를 거부한다', async () => {
    await expect(
      new AvailabilityService(prismaWith(transactionHarness())).replaceMonth(
        {
          ...base,
          entries: [
            { date: '2026-08-10', status: AvailabilityStatus.AVAILABLE },
            { date: '2026-08-10', status: AvailabilityStatus.UNAVAILABLE },
          ],
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(AvailabilityInputError);
  });

  it('존재하지 않는 날짜와 잘못된 형식을 거부한다', async () => {
    const service = new AvailabilityService(prismaWith(transactionHarness()));

    await expect(
      service.replaceMonth(
        { ...base, month: 2, entries: [{ date: '2026-02-30', status: AvailabilityStatus.MAYBE }] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(AvailabilityInputError);
    await expect(
      service.replaceMonth(
        { ...base, entries: [{ date: '2026-8-10', status: AvailabilityStatus.MAYBE }] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(AvailabilityInputError);
  });

  it('그 팀 구성원이 아니면 쓰지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.worshipTeamMember.findFirst.mockResolvedValueOnce(null);

    await expect(
      new AvailabilityService(prismaWith(transaction)).replaceMonth(
        { ...base, entries: [] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(AvailabilityNotFoundError);
  });

  it('month 범위를 강제한다', async () => {
    await expect(
      new AvailabilityService(prismaWith(transactionHarness())).replaceMonth(
        { ...base, month: 13, entries: [] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(AvailabilityInputError);
  });
});
