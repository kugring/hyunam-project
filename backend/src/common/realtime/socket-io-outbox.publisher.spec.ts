import { CafeOrderStatus } from '@prisma/client';

import { SocketIoOutboxPublisher } from './socket-io-outbox.publisher';

describe('SocketIoOutboxPublisher', () => {
  it('매핑된 이벤트를 envelope로 emit한다', async () => {
    const emitToRooms = jest.fn();
    const publisher = new SocketIoOutboxPublisher(
      { emitToRooms } as never,
      {
        cafeOrder: { findFirst: jest.fn().mockResolvedValue({ cafe_account_id: 7n }) },
        cafeWallet: { findFirst: jest.fn() },
      } as never,
      { resolveCall: jest.fn() } as never,
    );

    await publisher.publish({
      outboxEventId: 9n,
      aggregateType: 'CAFE_ORDER',
      aggregateId: 41n,
      eventType: 'CAFE_ORDER_CREATED',
      payload: { orderId: '41' },
      occurredAt: new Date('2026-08-06T12:00:00.000Z'),
      attempt: 1,
    });

    expect(emitToRooms).toHaveBeenCalledWith(
      ['keeper:cafe', 'cafeAccount:7'],
      'order:created',
      expect.objectContaining({
        outboxEventId: '9',
        payload: { orderId: '41' },
      }),
    );
  });

  it('COMPLETED 전이 시 tts:call을 추가한다', async () => {
    const emitToRooms = jest.fn();
    const resolveCall = jest.fn().mockResolvedValue({
      enabled: true,
      payload: { schemaVersion: 1, orderId: '41', text: '호출' },
    });
    const publisher = new SocketIoOutboxPublisher(
      { emitToRooms } as never,
      {
        cafeOrder: { findFirst: jest.fn().mockResolvedValue({ cafe_account_id: null }) },
        cafeWallet: { findFirst: jest.fn() },
      } as never,
      { resolveCall } as never,
    );

    await publisher.publish({
      outboxEventId: 10n,
      aggregateType: 'CAFE_ORDER',
      aggregateId: 41n,
      eventType: 'CAFE_ORDER_STATUS_CHANGED',
      payload: { orderId: '41', toStatus: CafeOrderStatus.COMPLETED },
      occurredAt: new Date('2026-08-06T12:00:00.000Z'),
      attempt: 1,
    });

    expect(resolveCall).toHaveBeenCalledWith(41n);
    expect(emitToRooms).toHaveBeenCalledWith(
      ['keeper:cafe'],
      'tts:call',
      expect.objectContaining({
        payload: expect.objectContaining({ orderId: '41' }),
      }),
    );
  });

  it('미매핑 타입은 emit하지 않는다', async () => {
    const emitToRooms = jest.fn();
    const publisher = new SocketIoOutboxPublisher(
      { emitToRooms } as never,
      { cafeOrder: { findFirst: jest.fn() }, cafeWallet: { findFirst: jest.fn() } } as never,
      { resolveCall: jest.fn() } as never,
    );
    await publisher.publish({
      outboxEventId: 1n,
      aggregateType: 'USER',
      aggregateId: 1n,
      eventType: 'USER_DELETED',
      payload: {},
      occurredAt: new Date(),
      attempt: 1,
    });
    expect(emitToRooms).not.toHaveBeenCalled();
  });
});
