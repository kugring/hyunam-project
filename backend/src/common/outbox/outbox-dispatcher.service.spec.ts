import { OutboxDispatcher } from './outbox-dispatcher.service';
import type {
  ClaimedOutboxEvent,
  OutboxDispatchOptions,
  OutboxPublisher,
  OutboxStore,
} from './outbox.types';

const OPTIONS: OutboxDispatchOptions = {
  pollIntervalMs: 1_000,
  maxRetries: 10,
  batchSize: 50,
  leaseMs: 30_000,
};

function event(id: bigint): ClaimedOutboxEvent {
  return {
    outboxEventId: id,
    aggregateType: 'CAFE_ORDER',
    aggregateId: id + 100n,
    eventType: 'order:updated',
    payload: { orderId: id.toString() },
    occurredAt: new Date('2026-08-04T00:00:00.000Z'),
    attempt: 1,
  };
}

function dependencies(events: ClaimedOutboxEvent[]) {
  const store = {
    claimPending: jest.fn().mockResolvedValue(events),
    markPublished: jest.fn().mockResolvedValue(true),
  } as unknown as OutboxStore;
  const publisher = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as OutboxPublisher;
  return { store, publisher };
}

describe('OutboxDispatcher', () => {
  it('claim한 이벤트를 순서대로 발행하고 성공 뒤에만 동일 attempt를 mark한다', async () => {
    const now = new Date('2026-08-04T01:00:00.000Z');
    const { store, publisher } = dependencies([event(1n), event(2n)]);
    const dispatcher = new OutboxDispatcher(store, publisher, OPTIONS);

    await expect(dispatcher.dispatchOnce(now)).resolves.toEqual({
      skipped: false,
      claimed: 2,
      published: 2,
      failed: 0,
      markConflicts: 0,
      failures: [],
    });
    expect(store.claimPending).toHaveBeenCalledWith({
      now,
      leaseMs: 30_000,
      maxRetries: 10,
      batchSize: 50,
    });
    expect(publisher.publish).toHaveBeenNthCalledWith(1, event(1n));
    expect(store.markPublished).toHaveBeenNthCalledWith(1, 1n, 1, expect.any(Date));
  });

  it('publish 실패 이벤트를 mark하지 않고 다음 이벤트를 계속 처리한다', async () => {
    const error = new Error('SOCKET_UNAVAILABLE');
    const { store, publisher } = dependencies([event(1n), event(2n)]);
    (publisher.publish as jest.Mock)
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(undefined);

    const result = await new OutboxDispatcher(store, publisher, OPTIONS).dispatchOnce();
    expect(result).toMatchObject({ claimed: 2, published: 1, failed: 1, markConflicts: 0 });
    expect(result.failures).toEqual([{ outboxEventId: 1n, stage: 'PUBLISH', error }]);
    expect(store.markPublished).toHaveBeenCalledTimes(1);
    expect(store.markPublished).toHaveBeenCalledWith(2n, 1, expect.any(Date));
  });

  it('mark CAS conflict와 mark DB 오류를 구분하고 다음 이벤트를 계속 처리한다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const { store, publisher } = dependencies([event(1n), event(2n), event(3n)]);
    (store.markPublished as jest.Mock)
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(true);

    const result = await new OutboxDispatcher(store, publisher, OPTIONS).dispatchOnce();
    expect(result).toMatchObject({ claimed: 3, published: 1, failed: 1, markConflicts: 1 });
    expect(result.failures).toEqual([
      { outboxEventId: 2n, stage: 'MARK_PUBLISHED', error },
    ]);
  });

  it('같은 dispatcher의 겹친 poll은 claim하지 않고 skipped 처리한다', async () => {
    let release: (events: ClaimedOutboxEvent[]) => void = () => undefined;
    const pending = new Promise<ClaimedOutboxEvent[]>((resolve) => {
      release = resolve;
    });
    const store = {
      claimPending: jest.fn().mockReturnValue(pending),
      markPublished: jest.fn(),
    } as unknown as OutboxStore;
    const publisher = { publish: jest.fn() } as unknown as OutboxPublisher;
    const dispatcher = new OutboxDispatcher(store, publisher, OPTIONS);

    const first = dispatcher.dispatchOnce();
    await expect(dispatcher.dispatchOnce()).resolves.toMatchObject({ skipped: true });
    release([]);
    await first;
    expect(store.claimPending).toHaveBeenCalledTimes(1);
  });

  it('claim 오류를 전달하고 running 상태를 해제한다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const store = {
      claimPending: jest.fn().mockRejectedValueOnce(error).mockResolvedValueOnce([]),
      markPublished: jest.fn(),
    } as unknown as OutboxStore;
    const publisher = { publish: jest.fn() } as unknown as OutboxPublisher;
    const dispatcher = new OutboxDispatcher(store, publisher, OPTIONS);

    await expect(dispatcher.dispatchOnce()).rejects.toBe(error);
    await expect(dispatcher.dispatchOnce()).resolves.toMatchObject({ skipped: false });
    expect(store.claimPending).toHaveBeenCalledTimes(2);
  });

  it.each([
    { ...OPTIONS, pollIntervalMs: 0 },
    { ...OPTIONS, maxRetries: 1.5 },
    { ...OPTIONS, batchSize: -1 },
    { ...OPTIONS, leaseMs: 999 },
  ])('잘못된 dispatcher 설정을 거부한다: %p', (options) => {
    const { store, publisher } = dependencies([]);
    expect(() => new OutboxDispatcher(store, publisher, options)).toThrow(RangeError);
  });
});
