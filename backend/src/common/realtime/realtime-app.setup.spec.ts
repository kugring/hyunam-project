import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { configureRealtimeApp, resolveSocketOrigins } from './realtime-app.setup';
import type { RedisIoAdapter } from './redis-io.adapter';

describe('realtime app setup', () => {
  it('SOCKET_CORS_ORIGIN이 있으면 HTTP origin 목록보다 우선한다', () => {
    expect(
      resolveSocketOrigins({
        CORS_ORIGINS: 'http://localhost:8243,https://hyunam.cloud',
        SOCKET_CORS_ORIGIN: 'https://socket.hyunam.cloud',
      }),
    ).toEqual(['https://socket.hyunam.cloud']);
  });

  it('별도 Socket origin이 없으면 중복을 제거한 HTTP CORS 목록을 사용한다', () => {
    expect(
      resolveSocketOrigins({
        CORS_ORIGINS: 'http://localhost:8243, http://localhost:8243,https://hyunam.cloud',
        SOCKET_CORS_ORIGIN: undefined,
      }),
    ).toEqual(['http://localhost:8243', 'https://hyunam.cloud']);
  });

  it('Redis 연결 확인 뒤 adapter를 애플리케이션에 등록한다', async () => {
    const config = {
      get: jest.fn((key: string) =>
        ({
          CORS_ORIGINS: 'http://localhost:8243',
          SOCKET_CORS_ORIGIN: undefined,
          REDIS_URL: 'redis://internal:6379',
        })[key],
      ),
    };
    const useWebSocketAdapter = jest.fn();
    const app = {
      get: jest.fn((token) => (token === ConfigService ? config : undefined)),
      useWebSocketAdapter,
    } as unknown as INestApplication;
    const adapter = {
      connectToRedis: jest.fn().mockResolvedValue(true),
    } as unknown as RedisIoAdapter;
    const factory = jest.fn().mockReturnValue(adapter);

    await expect(configureRealtimeApp(app, factory)).resolves.toBe(adapter);
    expect(factory).toHaveBeenCalledWith(app, {
      allowedOrigins: ['http://localhost:8243'],
      redisUrl: 'redis://internal:6379',
    });
    expect(adapter.connectToRedis).toHaveBeenCalledTimes(1);
    expect(useWebSocketAdapter).toHaveBeenCalledWith(adapter);
  });

  it('Redis 연결 실패 시 adapter를 등록하지 않고 startup 오류를 전달한다', async () => {
    const error = new Error('REDIS_UNAVAILABLE');
    const config = {
      get: jest.fn((key: string) =>
        ({ CORS_ORIGINS: 'http://localhost:8243', REDIS_URL: 'redis://internal:6379' })[
          key
        ],
      ),
    };
    const app = {
      get: jest.fn().mockReturnValue(config),
      useWebSocketAdapter: jest.fn(),
    } as unknown as INestApplication;
    const adapter = {
      connectToRedis: jest.fn().mockRejectedValue(error),
    } as unknown as RedisIoAdapter;

    await expect(configureRealtimeApp(app, jest.fn().mockReturnValue(adapter))).rejects.toBe(
      error,
    );
    expect(app.useWebSocketAdapter).not.toHaveBeenCalled();
  });
});
