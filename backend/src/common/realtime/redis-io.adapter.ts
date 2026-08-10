import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';

const REDIS_CHANNEL_PREFIX = 'hyunam:socket.io';

export interface RedisLifecycleClient {
  readonly status: string;
  connect(): Promise<unknown>;
  duplicate(): RedisLifecycleClient;
  quit(): Promise<unknown>;
  disconnect(reconnect?: boolean): void;
}

export interface RedisIoAdapterOptions {
  allowedOrigins: readonly string[];
  redisUrl?: string;
}

export interface RedisIoAdapterDependencies {
  createRedisClient?: (redisUrl: string) => RedisLifecycleClient;
  createSocketAdapter?: typeof createAdapter;
}

const createRedisClient = (redisUrl: string): RedisLifecycleClient =>
  new Redis(redisUrl, {
    connectTimeout: 5_000,
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: (attempt) => (attempt <= 3 ? attempt * 200 : null),
  });

export class RedisIoAdapter extends IoAdapter {
  private readonly options: RedisIoAdapterOptions;
  private readonly redisClientFactory: (redisUrl: string) => RedisLifecycleClient;
  private readonly socketAdapterFactory: typeof createAdapter;
  private adapterConstructor?: ReturnType<typeof createAdapter>;
  private publisher?: RedisLifecycleClient;
  private subscriber?: RedisLifecycleClient;

  constructor(
    appOrHttpServer: INestApplicationContext | object,
    options: RedisIoAdapterOptions,
    dependencies: RedisIoAdapterDependencies = {},
  ) {
    super(appOrHttpServer);
    if (options.allowedOrigins.length === 0) {
      throw new Error('Socket.IO CORS origin이 하나 이상 필요합니다.');
    }
    this.options = options;
    this.redisClientFactory = dependencies.createRedisClient ?? createRedisClient;
    this.socketAdapterFactory = dependencies.createSocketAdapter ?? createAdapter;
  }

  async connectToRedis(): Promise<boolean> {
    const redisUrl = this.options.redisUrl?.trim();
    if (redisUrl === undefined || redisUrl === '') return false;
    if (this.publisher !== undefined || this.subscriber !== undefined) {
      throw new Error('Redis Socket.IO adapter가 이미 초기화되었습니다.');
    }

    const publisher = this.redisClientFactory(redisUrl);
    const subscriber = publisher.duplicate();
    this.publisher = publisher;
    this.subscriber = subscriber;
    try {
      await Promise.all([publisher.connect(), subscriber.connect()]);
      this.adapterConstructor = this.socketAdapterFactory(publisher, subscriber, {
        key: REDIS_CHANNEL_PREFIX,
        publishOnSpecificResponseChannel: true,
      });
      return true;
    } catch (error) {
      await this.disconnectClients(true);
      throw error;
    }
  }

  createIOServer(port: number, options: Partial<ServerOptions> = {}): Server {
    const server = super.createIOServer(port, {
      ...options,
      cors: {
        ...options.cors,
        origin: [...this.options.allowedOrigins],
        credentials: true,
      },
    }) as Server;
    if (this.adapterConstructor !== undefined) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }

  override async dispose(): Promise<void> {
    await this.disconnectClients(false);
    await super.dispose();
  }

  private async disconnectClients(force: boolean): Promise<void> {
    const clients = [this.publisher, this.subscriber].filter(
      (client): client is RedisLifecycleClient => client !== undefined,
    );
    this.publisher = undefined;
    this.subscriber = undefined;
    this.adapterConstructor = undefined;

    await Promise.all(
      clients.map(async (client) => {
        if (force || client.status === 'wait' || client.status === 'end') {
          client.disconnect(false);
          return;
        }
        try {
          await client.quit();
        } catch {
          client.disconnect(false);
        }
      }),
    );
  }
}
