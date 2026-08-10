import type { Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { PrismaOutboxStore } from './prisma-outbox.store';

function candidate(id: bigint, retryCount: number, updatedAt: Date) {
  return {
    id,
    aggregate_type: 'CAFE_ORDER',
    aggregate_id: 90n + id,
    event_type: 'order:updated',
    payload: { orderId: id.toString() } satisfies Prisma.JsonObject,
    retry_count: retryCount,
    created_at: new Date('2026-08-04T00:00:00.000Z'),
    updated_at: updatedAt,
  };
}

describe('PrismaOutboxStore', () => {
  it('미발행·활성·retry 미만·lease 만료 후보만 조회하고 CAS 성공 행만 claim한다', async () => {
    const now = new Date('2026-08-04T01:00:00.000Z');
    const first = candidate(1n, 0, new Date('2026-08-04T00:59:59.000Z'));
    const second = candidate(2n, 2, new Date('2026-08-04T00:00:00.000Z'));
    const findMany = jest.fn().mockResolvedValue([first, second]);
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const transaction = { outboxEvent: { findMany, updateMany } };
    const prisma = {
      $transaction: jest.fn(async (callback) => callback(transaction)),
    } as unknown as PrismaService;

    await expect(
      new PrismaOutboxStore(prisma).claimPending({
        now,
        leaseMs: 30_000,
        maxRetries: 10,
        batchSize: 50,
      }),
    ).resolves.toEqual([
      {
        outboxEventId: 1n,
        aggregateType: 'CAFE_ORDER',
        aggregateId: 91n,
        eventType: 'order:updated',
        payload: { orderId: '1' },
        occurredAt: new Date('2026-08-04T00:00:00.000Z'),
        attempt: 1,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        deleted_at: null,
        published_at: null,
        retry_count: { lt: 10 },
        OR: [
          { retry_count: 0 },
          { updated_at: { lte: new Date('2026-08-04T00:59:30.000Z') } },
        ],
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: 50,
      select: expect.any(Object),
    });
    expect(updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: 1n,
        deleted_at: null,
        published_at: null,
        retry_count: 0,
        updated_at: first.updated_at,
      },
      data: { retry_count: { increment: 1 }, updated_at: now },
    });
  });

  it('동일 attempt가 미발행일 때만 published_at을 CAS 기록한다', async () => {
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const prisma = { outboxEvent: { updateMany } } as unknown as PrismaService;
    const store = new PrismaOutboxStore(prisma);
    const publishedAt = new Date('2026-08-04T01:00:00.000Z');

    await expect(store.markPublished(1n, 3, publishedAt)).resolves.toBe(true);
    await expect(store.markPublished(1n, 3, publishedAt)).resolves.toBe(false);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 1n,
        deleted_at: null,
        published_at: null,
        retry_count: 3,
      },
      data: { published_at: publishedAt },
    });
  });

  it('claim DB 오류를 숨기지 않는다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(error),
    } as unknown as PrismaService;

    await expect(
      new PrismaOutboxStore(prisma).claimPending({
        now: new Date(),
        leaseMs: 30_000,
        maxRetries: 10,
        batchSize: 50,
      }),
    ).rejects.toBe(error);
  });
});
