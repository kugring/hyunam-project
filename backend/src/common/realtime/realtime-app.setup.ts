import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AppEnvironment } from '@/common/config';

import { RedisIoAdapter, type RedisIoAdapterOptions } from './redis-io.adapter';

export type RealtimeAdapterFactory = (
  app: INestApplication,
  options: RedisIoAdapterOptions,
) => RedisIoAdapter;

type SocketOriginEnvironment = Pick<AppEnvironment, 'CORS_ORIGINS' | 'SOCKET_CORS_ORIGIN'>;

export function resolveSocketOrigins(environment: SocketOriginEnvironment): string[] {
  const source = environment.SOCKET_CORS_ORIGIN ?? environment.CORS_ORIGINS;
  const origins = [...new Set(source.split(',').map((value) => value.trim()).filter(Boolean))];
  if (origins.length === 0) throw new Error('Socket.IO CORS origin이 하나 이상 필요합니다.');
  return origins;
}

export async function configureRealtimeApp(
  app: INestApplication,
  adapterFactory: RealtimeAdapterFactory = (target, options) =>
    new RedisIoAdapter(target, options),
): Promise<RedisIoAdapter> {
  const config = app.get<ConfigService<AppEnvironment, true>>(ConfigService);
  const adapter = adapterFactory(app, {
    allowedOrigins: resolveSocketOrigins({
      CORS_ORIGINS: config.get('CORS_ORIGINS', { infer: true }),
      SOCKET_CORS_ORIGIN: config.get('SOCKET_CORS_ORIGIN', { infer: true }),
    }),
    redisUrl: config.get('REDIS_URL', { infer: true }),
  });
  await adapter.connectToRedis();
  app.useWebSocketAdapter(adapter);
  return adapter;
}
