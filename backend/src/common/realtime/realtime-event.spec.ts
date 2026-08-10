import { createRealtimeEvent } from './realtime-event';

describe('createRealtimeEvent', () => {
  it('Outbox ID·시각·중첩 BIGINT payload를 JSON-safe 값으로 직렬화한다', () => {
    const occurredAt = new Date('2026-08-04T03:04:05.678Z');
    expect(
      createRealtimeEvent({
        outboxEventId: 9_007_199_254_740_993n,
        occurredAt,
        payload: { accountId: 2n, nested: [{ amount: 3_000n }] },
      }),
    ).toEqual({
      outboxEventId: '9007199254740993',
      occurredAt: '2026-08-04T03:04:05.678Z',
      payload: { accountId: '2', nested: [{ amount: '3000' }] },
    });
  });

  it.each([0n, -1n, 9_223_372_036_854_775_808n])(
    '잘못된 Outbox ID %p를 거부한다',
    (outboxEventId) => {
      expect(() =>
        createRealtimeEvent({ outboxEventId, occurredAt: new Date(), payload: {} }),
      ).toThrow(RangeError);
    },
  );

  it('유효하지 않은 event 시각을 거부한다', () => {
    expect(() =>
      createRealtimeEvent({ outboxEventId: 1n, occurredAt: new Date('invalid'), payload: {} }),
    ).toThrow(RangeError);
  });
});
