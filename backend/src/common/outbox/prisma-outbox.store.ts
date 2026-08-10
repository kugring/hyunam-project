import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/common/database';

import type {
  ClaimedOutboxEvent,
  ClaimOutboxOptions,
  OutboxStore,
} from './outbox.types';

@Injectable()
export class PrismaOutboxStore implements OutboxStore {
  constructor(private readonly prisma: PrismaService) {}

  claimPending(options: ClaimOutboxOptions): Promise<ClaimedOutboxEvent[]> {
    const staleBefore = new Date(options.now.getTime() - options.leaseMs);
    return this.prisma.$transaction(async (transaction) => {
      const candidates = await transaction.outboxEvent.findMany({
        where: {
          deleted_at: null,
          published_at: null,
          retry_count: { lt: options.maxRetries },
          OR: [{ retry_count: 0 }, { updated_at: { lte: staleBefore } }],
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: options.batchSize,
        select: {
          id: true,
          aggregate_type: true,
          aggregate_id: true,
          event_type: true,
          payload: true,
          retry_count: true,
          created_at: true,
          updated_at: true,
        },
      });

      const claimed: ClaimedOutboxEvent[] = [];
      for (const candidate of candidates) {
        const updated = await transaction.outboxEvent.updateMany({
          where: {
            id: candidate.id,
            deleted_at: null,
            published_at: null,
            retry_count: candidate.retry_count,
            updated_at: candidate.updated_at,
          },
          data: {
            retry_count: { increment: 1 },
            updated_at: options.now,
          },
        });
        if (updated.count !== 1) continue;
        claimed.push({
          outboxEventId: candidate.id,
          aggregateType: candidate.aggregate_type,
          aggregateId: candidate.aggregate_id,
          eventType: candidate.event_type,
          payload: candidate.payload,
          occurredAt: candidate.created_at,
          attempt: candidate.retry_count + 1,
        });
      }
      return claimed;
    });
  }

  async markPublished(
    outboxEventId: bigint,
    attempt: number,
    publishedAt: Date,
  ): Promise<boolean> {
    const result = await this.prisma.outboxEvent.updateMany({
      where: {
        id: outboxEventId,
        deleted_at: null,
        published_at: null,
        retry_count: attempt,
      },
      data: { published_at: publishedAt },
    });
    return result.count === 1;
  }
}
