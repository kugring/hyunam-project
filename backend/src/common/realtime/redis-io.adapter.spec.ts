import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server } from 'socket.io';

import {
  RedisIoAdapter,
  type RedisLifecycleClient,
} from './redis-io.adapter';

interface ClientMock extends RedisLifecycleClient {
  connect: jest.Mock;
  duplicate: jest.Mock;
  quit: jest.Mock;
  disconnect: jest.Mock;
}

function clientMock(status = 'ready'): ClientMock {
  return {
    status,
    connect: jest.fn().mockResolvedValue(undefined),
    duplicate: jest.fn(),
    quit: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
  };
}

describe('RedisIoAdapter', () => {
  it('Redis URL이 없으면 외부 client 없이 단일 인스턴스로 구성한다', async () => {
    const createRedisClient = jest.fn();
    const adapter = new RedisIoAdapter(
      {},
      { allowedOrigins: ['http://localhost:8243'] },
      { createRedisClient },
    );

    await expect(adapter.connectToRedis()).resolves.toBe(false);
    expect(createRedisClient).not.toHaveBeenCalled();
  });

  it('publisher·subscriber 연결 뒤 격리된 Redis adapter를 Socket server에 적용한다', async () => {
    const publisher = clientMock();
    const subscriber = clientMock();
    publisher.duplicate.mockReturnValue(subscriber);
    const adapterConstructor = jest.fn();
    const createSocketAdapter = jest.fn().mockReturnValue(adapterConstructor);
    const adapter = new RedisIoAdapter(
      {},
      {
        allowedOrigins: ['https://hyunam.cloud'],
        redisUrl: 'redis://internal:6379',
      },
      {
        createRedisClient: jest.fn().mockReturnValue(publisher),
        createSocketAdapter,
      },
    );
    const server = { adapter: jest.fn() } as unknown as Server;
    const baseCreate = jest
      .spyOn(IoAdapter.prototype, 'createIOServer')
      .mockReturnValue(server);
    try {
      await expect(adapter.connectToRedis()).resolves.toBe(true);
      expect(publisher.connect).toHaveBeenCalledTimes(1);
      expect(subscriber.connect).toHaveBeenCalledTimes(1);
      expect(createSocketAdapter).toHaveBeenCalledWith(publisher, subscriber, {
        key: 'hyunam:socket.io',
        publishOnSpecificResponseChannel: true,
      });

      expect(adapter.createIOServer(0, { path: '/socket.io' })).toBe(server);
      expect(baseCreate).toHaveBeenCalledWith(0, {
        path: '/socket.io',
        cors: { origin: ['https://hyunam.cloud'], credentials: true },
      });
      expect(server.adapter).toHaveBeenCalledWith(adapterConstructor);
    } finally {
      baseCreate.mockRestore();
      await adapter.dispose();
    }
  });

  it('Redis 연결 실패 시 두 client를 강제 종료하고 오류를 숨기지 않는다', async () => {
    const error = new Error('REDIS_UNAVAILABLE');
    const publisher = clientMock('connecting');
    const subscriber = clientMock('connecting');
    publisher.connect.mockRejectedValue(error);
    publisher.duplicate.mockReturnValue(subscriber);
    const adapter = new RedisIoAdapter(
      {},
      { allowedOrigins: ['http://localhost:8243'], redisUrl: 'redis://internal:6379' },
      { createRedisClient: jest.fn().mockReturnValue(publisher) },
    );

    await expect(adapter.connectToRedis()).rejects.toBe(error);
    expect(publisher.disconnect).toHaveBeenCalledWith(false);
    expect(subscriber.disconnect).toHaveBeenCalledWith(false);
  });

  it('dispose는 연결된 client를 정상 quit하고 실패 client는 disconnect한다', async () => {
    const publisher = clientMock();
    const subscriber = clientMock();
    publisher.duplicate.mockReturnValue(subscriber);
    subscriber.quit.mockRejectedValue(new Error('QUIT_FAILED'));
    const adapter = new RedisIoAdapter(
      {},
      { allowedOrigins: ['http://localhost:8243'], redisUrl: 'redis://internal:6379' },
      { createRedisClient: jest.fn().mockReturnValue(publisher) },
    );
    await adapter.connectToRedis();

    await adapter.dispose();
    expect(publisher.quit).toHaveBeenCalledTimes(1);
    expect(subscriber.quit).toHaveBeenCalledTimes(1);
    expect(subscriber.disconnect).toHaveBeenCalledWith(false);
  });

  it('빈 CORS allowlist를 거부한다', () => {
    expect(() => new RedisIoAdapter({}, { allowedOrigins: [] })).toThrow(
      'Socket.IO CORS origin',
    );
  });
});
