import { serializeBigInt } from '@/common/http';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export type BigIntStringified<T> = T extends bigint
  ? string
  : T extends Date
    ? T
    : T extends readonly (infer Item)[]
      ? BigIntStringified<Item>[]
      : T extends object
        ? { [Key in keyof T]: BigIntStringified<T[Key]> }
        : T;

export interface RealtimeEventEnvelope<T> {
  outboxEventId: string;
  occurredAt: string;
  payload: T;
}

export interface RealtimeEventInput<T> {
  outboxEventId: bigint;
  occurredAt: Date;
  payload: T;
}

export function createRealtimeEvent<T>(
  input: RealtimeEventInput<T>,
): RealtimeEventEnvelope<BigIntStringified<T>> {
  if (input.outboxEventId <= 0n || input.outboxEventId > MYSQL_SIGNED_BIGINT_MAX) {
    throw new RangeError('Outbox event ID는 양의 signed BIGINT여야 합니다.');
  }
  if (Number.isNaN(input.occurredAt.getTime())) {
    throw new RangeError('Outbox event 시각이 유효하지 않습니다.');
  }
  return {
    outboxEventId: input.outboxEventId.toString(10),
    occurredAt: input.occurredAt.toISOString(),
    payload: serializeBigInt(input.payload) as BigIntStringified<T>,
  };
}
