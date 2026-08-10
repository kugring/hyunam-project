import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import type { AppEnvironment } from '@/common/config';

import type { OutboxDispatcher } from './outbox-dispatcher.service';
import { OutboxPoller } from './outbox-poller.service';
import type { OutboxDispatchOptions } from './outbox.types';

const OPTIONS: OutboxDispatchOptions = {
  pollIntervalMs: 1_000,
  maxRetries: 10,
  batchSize: 50,
  leaseMs: 30_000,
};

function config(nodeEnv: AppEnvironment['NODE_ENV']): ConfigService<AppEnvironment, true> {
  return { get: jest.fn().mockReturnValue(nodeEnv) } as unknown as ConfigService<
    AppEnvironment,
    true
  >;
}

describe('OutboxPoller', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('test 환경에서는 timer와 dispatch를 시작하지 않는다', () => {
    const dispatcher = { dispatchOnce: jest.fn() } as unknown as OutboxDispatcher;
    const poller = new OutboxPoller(dispatcher, config('test'), OPTIONS);

    poller.onApplicationBootstrap();
    jest.advanceTimersByTime(5_000);
    expect(dispatcher.dispatchOnce).not.toHaveBeenCalled();
  });

  it('test 외 환경에서 interval마다 dispatch하고 module destroy 후 중단한다', async () => {
    const dispatcher = {
      dispatchOnce: jest.fn().mockResolvedValue({}),
    } as unknown as OutboxDispatcher;
    const poller = new OutboxPoller(dispatcher, config('development'), OPTIONS);
    poller.onApplicationBootstrap();

    jest.advanceTimersByTime(1_000);
    await Promise.resolve();
    expect(dispatcher.dispatchOnce).toHaveBeenCalledTimes(1);

    poller.onModuleDestroy();
    jest.advanceTimersByTime(5_000);
    expect(dispatcher.dispatchOnce).toHaveBeenCalledTimes(1);
  });

  it('dispatch 오류의 민감 message를 기록하지 않고 다음 interval을 유지한다', async () => {
    const logger = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const dispatcher = {
      dispatchOnce: jest
        .fn()
        .mockRejectedValueOnce(new Error('database credential'))
        .mockResolvedValueOnce({}),
    } as unknown as OutboxDispatcher;
    const poller = new OutboxPoller(dispatcher, config('production'), OPTIONS);
    try {
      poller.onApplicationBootstrap();
      jest.advanceTimersByTime(1_000);
      await Promise.resolve();
      await Promise.resolve();
      expect(logger).toHaveBeenCalledWith('Outbox dispatch 실패: Error');
      expect(logger).not.toHaveBeenCalledWith(expect.stringContaining('credential'));

      jest.advanceTimersByTime(1_000);
      await Promise.resolve();
      expect(dispatcher.dispatchOnce).toHaveBeenCalledTimes(2);
    } finally {
      poller.onModuleDestroy();
      logger.mockRestore();
    }
  });
});
