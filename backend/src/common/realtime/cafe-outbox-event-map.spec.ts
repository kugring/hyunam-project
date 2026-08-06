import type { Prisma } from '@prisma/client';

import type { ClaimedOutboxEvent } from '@/common/outbox';

import { mapCafeOutboxEvent } from './cafe-outbox-event-map';

function event(
  eventType: string,
  payload: Prisma.JsonObject,
  aggregateId = 1n,
): ClaimedOutboxEvent {
  return {
    outboxEventId: 9n,
    aggregateType: 'X',
    aggregateId,
    eventType,
    payload,
    occurredAt: new Date('2026-08-06T12:00:00.000Z'),
    attempt: 1,
  };
}

describe('mapCafeOutboxEvent', () => {
  it('현금 생성은 keeper room', () => {
    expect(mapCafeOutboxEvent(event('CASH_ORDER_REQUEST_CREATED', { requestId: '1' }))).toEqual([
      {
        eventName: 'cashRequest:created',
        rooms: ['keeper:cafe'],
        payload: { requestId: '1' },
      },
    ]);
  });

  it('현금 상태에 따라 이벤트 이름을 고른다', () => {
    expect(
      mapCafeOutboxEvent(
        event('CASH_ORDER_REQUEST_STATUS_CHANGED', { status: 'EXPIRED', requestId: '1' }),
      )[0]?.eventName,
    ).toBe('cashRequest:expired');
  });

  it('지갑 변경은 cafeAccount room', () => {
    expect(
      mapCafeOutboxEvent(event('CAFE_WALLET_BALANCE_CHANGED', { walletId: '3' }), {
        cafeAccountId: 7n,
      }),
    ).toEqual([
      {
        eventName: 'wallet:updated',
        rooms: ['cafeAccount:7'],
        payload: { walletId: '3' },
      },
    ]);
  });

  it('카탈로그 변경은 kiosk:broadcast', () => {
    expect(mapCafeOutboxEvent(event('CAFE_CATALOG_CHANGED', { action: 'UPDATE' }))).toEqual([
      {
        eventName: 'menu:updated',
        rooms: ['kiosk:broadcast'],
        payload: { action: 'UPDATE' },
      },
    ]);
  });

  it('미매핑 타입은 빈 배열', () => {
    expect(mapCafeOutboxEvent(event('USER_DELETED', {}))).toEqual([]);
  });
});
