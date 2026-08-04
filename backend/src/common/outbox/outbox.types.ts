import type { Prisma } from '@prisma/client';

export const OUTBOX_STORE = Symbol('OUTBOX_STORE');
export const OUTBOX_PUBLISHER = Symbol('OUTBOX_PUBLISHER');
export const OUTBOX_DISPATCH_OPTIONS = Symbol('OUTBOX_DISPATCH_OPTIONS');

export interface ClaimedOutboxEvent {
  outboxEventId: bigint;
  aggregateType: string;
  aggregateId: bigint;
  eventType: string;
  payload: Prisma.JsonValue;
  occurredAt: Date;
  attempt: number;
}

export interface ClaimOutboxOptions {
  now: Date;
  leaseMs: number;
  maxRetries: number;
  batchSize: number;
}

export interface OutboxStore {
  claimPending(options: ClaimOutboxOptions): Promise<ClaimedOutboxEvent[]>;
  markPublished(outboxEventId: bigint, attempt: number, publishedAt: Date): Promise<boolean>;
}

export interface OutboxPublisher {
  publish(event: ClaimedOutboxEvent): Promise<void>;
}

export interface OutboxDispatchOptions {
  pollIntervalMs: number;
  maxRetries: number;
  batchSize: number;
  leaseMs: number;
}

export type OutboxFailureStage = 'PUBLISH' | 'MARK_PUBLISHED';

export interface OutboxDispatchFailure {
  outboxEventId: bigint;
  stage: OutboxFailureStage;
  error: unknown;
}

export interface OutboxDispatchResult {
  skipped: boolean;
  claimed: number;
  published: number;
  failed: number;
  markConflicts: number;
  failures: OutboxDispatchFailure[];
}
