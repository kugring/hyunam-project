import { Inject, Injectable } from '@nestjs/common';

import {
  OUTBOX_DISPATCH_OPTIONS,
  OUTBOX_PUBLISHER,
  OUTBOX_STORE,
  type OutboxDispatchFailure,
  type OutboxDispatchOptions,
  type OutboxDispatchResult,
  type OutboxPublisher,
  type OutboxStore,
} from './outbox.types';

@Injectable()
export class OutboxDispatcher {
  private running = false;

  constructor(
    @Inject(OUTBOX_STORE) private readonly store: OutboxStore,
    @Inject(OUTBOX_PUBLISHER) private readonly publisher: OutboxPublisher,
    @Inject(OUTBOX_DISPATCH_OPTIONS) private readonly options: OutboxDispatchOptions,
  ) {
    this.validateOptions(options);
  }

  async dispatchOnce(now = new Date()): Promise<OutboxDispatchResult> {
    if (this.running) return this.emptyResult(true);
    this.running = true;
    try {
      const events = await this.store.claimPending({
        now,
        leaseMs: this.options.leaseMs,
        maxRetries: this.options.maxRetries,
        batchSize: this.options.batchSize,
      });
      let published = 0;
      let markConflicts = 0;
      const failures: OutboxDispatchFailure[] = [];

      for (const event of events) {
        try {
          await this.publisher.publish(event);
        } catch (error) {
          failures.push({ outboxEventId: event.outboxEventId, stage: 'PUBLISH', error });
          continue;
        }

        try {
          const marked = await this.store.markPublished(
            event.outboxEventId,
            event.attempt,
            new Date(),
          );
          if (marked) published += 1;
          else markConflicts += 1;
        } catch (error) {
          failures.push({
            outboxEventId: event.outboxEventId,
            stage: 'MARK_PUBLISHED',
            error,
          });
        }
      }

      return {
        skipped: false,
        claimed: events.length,
        published,
        failed: failures.length,
        markConflicts,
        failures,
      };
    } finally {
      this.running = false;
    }
  }

  private emptyResult(skipped: boolean): OutboxDispatchResult {
    return {
      skipped,
      claimed: 0,
      published: 0,
      failed: 0,
      markConflicts: 0,
      failures: [],
    };
  }

  private validateOptions(options: OutboxDispatchOptions): void {
    for (const [name, value] of Object.entries(options)) {
      if (!Number.isSafeInteger(value) || value <= 0) {
        throw new RangeError(`${name}은 양의 안전한 정수여야 합니다.`);
      }
    }
    if (options.leaseMs < options.pollIntervalMs) {
      throw new RangeError('Outbox lease는 poll interval 이상이어야 합니다.');
    }
  }
}
