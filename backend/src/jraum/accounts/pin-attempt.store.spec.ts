import type { ConfigService } from '@nestjs/config';
import type Redis from 'ioredis';

import type { AppEnvironment } from '@/common/config';

import {
  InMemoryPinAttemptStore,
  RedisPinAttemptStore,
} from './pin-attempt.store';

function config(redisUrl?: string) {
  return {
    get: jest.fn().mockReturnValue(redisUrl),
  } as unknown as ConfigService<AppEnvironment, true>;
}

describe('InMemoryPinAttemptStore', () => {
  it('N번째 실패부터 고정 window 동안 blocked로 판단한다', async () => {
    let now = 1_000;
    const store = new InMemoryPinAttemptStore(() => now);

    await expect(store.consume('client:a', 3, 10)).resolves.toEqual({
      count: 1,
      blocked: false,
      retryAfterSeconds: 10,
    });
    await store.consume('client:a', 3, 10);
    await expect(store.consume('client:a', 3, 10)).resolves.toMatchObject({
      count: 3,
      blocked: true,
    });

    now += 10_000;
    await expect(store.check('client:a', 3)).resolves.toEqual({
      count: 0,
      blocked: false,
      retryAfterSeconds: 0,
    });
  });

  it('clear는 account 성공 시 해당 key만 초기화한다', async () => {
    const store = new InMemoryPinAttemptStore(() => 1_000);
    await store.consume('account:1', 1, 300);
    await store.consume('client:a', 1, 300);

    await store.clear('account:1');

    await expect(store.check('account:1', 1)).resolves.toMatchObject({ count: 0 });
    await expect(store.check('client:a', 1)).resolves.toMatchObject({
      count: 1,
      blocked: true,
    });
  });

  it('빈 key·0 이하 limit/window를 거부한다', async () => {
    const store = new InMemoryPinAttemptStore();
    await expect(store.consume('', 1, 10)).rejects.toThrow(RangeError);
    await expect(store.consume('key', 0, 10)).rejects.toThrow(RangeError);
    await expect(store.consume('key', 1, 0)).rejects.toThrow(RangeError);
  });
});

describe('RedisPinAttemptStore', () => {
  it('REDIS_URL이 없으면 동일한 process-local 계약을 사용한다', async () => {
    const store = new RedisPinAttemptStore(config());
    await store.consume('client:a', 2, 10);
    await expect(store.consume('client:a', 2, 10)).resolves.toMatchObject({
      count: 2,
      blocked: true,
    });
  });

  it('Redis에서는 Lua 결과를 상태로 파싱하고 prefix key만 사용한다', async () => {
    const redis = {
      status: 'ready',
      eval: jest
        .fn()
        .mockResolvedValueOnce([5, 299, 1])
        .mockResolvedValueOnce([4, 200, 0]),
      del: jest.fn().mockResolvedValue(1),
      quit: jest.fn().mockResolvedValue('OK'),
      disconnect: jest.fn(),
    } as unknown as Redis;
    const store = new RedisPinAttemptStore(config('redis://localhost:6379'), {
      createClient: () => redis,
    });

    await expect(store.consume('client:digest', 5, 300)).resolves.toEqual({
      count: 5,
      blocked: true,
      retryAfterSeconds: 299,
    });
    await expect(store.check('client:digest', 5)).resolves.toEqual({
      count: 4,
      blocked: false,
      retryAfterSeconds: 200,
    });
    expect((redis.eval as jest.Mock).mock.calls[0][2]).toBe(
      'hyunam:pin-attempt:client:digest',
    );
    await store.clear('client:digest');
    expect(redis.del).toHaveBeenCalledWith('hyunam:pin-attempt:client:digest');
    await store.onModuleDestroy();
    expect(redis.quit).toHaveBeenCalled();
  });

  it('Redis 연결·명령 오류는 in-memory로 숨기지 않는다', async () => {
    const error = new Error('REDIS_UNAVAILABLE');
    const redis = {
      status: 'wait',
      connect: jest.fn().mockRejectedValue(error),
      disconnect: jest.fn(),
    } as unknown as Redis;
    const store = new RedisPinAttemptStore(config('redis://localhost:6379'), {
      createClient: () => redis,
    });

    await expect(store.check('client:digest', 5)).rejects.toBe(error);
  });
});
