import { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import type { AppEnvironment } from '@/common/config';

const KEY_PREFIX = 'hyunam:pin-attempt:';

const CONSUME_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[2])
end
local ttl = redis.call('TTL', KEYS[1])
local blocked = 0
if count >= tonumber(ARGV[1]) then blocked = 1 end
return {count, ttl, blocked}
`;

const CHECK_SCRIPT = `
local value = redis.call('GET', KEYS[1])
if not value then return {0, 0, 0} end
local count = tonumber(value)
local ttl = redis.call('TTL', KEYS[1])
local blocked = 0
if count >= tonumber(ARGV[1]) then blocked = 1 end
return {count, ttl, blocked}
`;

export const PIN_ATTEMPT_STORE = Symbol('PIN_ATTEMPT_STORE');

export interface PinAttemptState {
  count: number;
  blocked: boolean;
  retryAfterSeconds: number;
}

export interface PinAttemptStore {
  check(key: string, limit: number): Promise<PinAttemptState>;
  consume(key: string, limit: number, windowSeconds: number): Promise<PinAttemptState>;
  clear(key: string): Promise<void>;
}

export interface RedisPinAttemptStoreDependencies {
  createClient?: (redisUrl: string) => Redis;
}

interface MemoryEntry {
  count: number;
  expiresAtMs: number;
}

export class InMemoryPinAttemptStore implements PinAttemptStore {
  private readonly entries = new Map<string, MemoryEntry>();

  constructor(private readonly nowMs: () => number = Date.now) {}

  async check(key: string, limit: number): Promise<PinAttemptState> {
    this.validateKeyAndLimit(key, limit);
    const entry = this.activeEntry(key);
    if (entry === undefined) return { count: 0, blocked: false, retryAfterSeconds: 0 };
    return this.toState(entry, limit);
  }

  async consume(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<PinAttemptState> {
    this.validateKeyAndLimit(key, limit);
    if (!Number.isInteger(windowSeconds) || windowSeconds <= 0) {
      throw new RangeError('PIN attempt window는 양의 정수 초여야 합니다.');
    }
    const current = this.activeEntry(key);
    const entry = current ?? {
      count: 0,
      expiresAtMs: this.nowMs() + windowSeconds * 1_000,
    };
    entry.count += 1;
    this.entries.set(key, entry);
    return this.toState(entry, limit);
  }

  async clear(key: string): Promise<void> {
    if (key.trim().length === 0) throw new RangeError('PIN attempt key가 필요합니다.');
    this.entries.delete(key);
  }

  private activeEntry(key: string): MemoryEntry | undefined {
    const entry = this.entries.get(key);
    if (entry !== undefined && entry.expiresAtMs <= this.nowMs()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  private toState(entry: MemoryEntry, limit: number): PinAttemptState {
    return {
      count: entry.count,
      blocked: entry.count >= limit,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.expiresAtMs - this.nowMs()) / 1_000)),
    };
  }

  private validateKeyAndLimit(key: string, limit: number): void {
    if (key.trim().length === 0) throw new RangeError('PIN attempt key가 필요합니다.');
    if (!Number.isInteger(limit) || limit <= 0) {
      throw new RangeError('PIN attempt limit은 양의 정수여야 합니다.');
    }
  }
}

export class RedisPinAttemptStore implements PinAttemptStore, OnModuleDestroy {
  private readonly memory = new InMemoryPinAttemptStore();
  private redis?: Redis;
  private readonly createClient: (redisUrl: string) => Redis;

  constructor(
    private readonly config: ConfigService<AppEnvironment, true>,
    dependencies: RedisPinAttemptStoreDependencies = {},
  ) {
    this.createClient = dependencies.createClient ?? ((redisUrl) => new Redis(redisUrl, {
      connectTimeout: 5_000,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: (attempt) => (attempt <= 3 ? attempt * 200 : null),
    }));
  }

  async check(key: string, limit: number): Promise<PinAttemptState> {
    this.validate(key, limit);
    const redis = await this.redisClient();
    if (redis === null) return this.memory.check(key, limit);
    const result = await redis.eval(CHECK_SCRIPT, 1, this.redisKey(key), limit);
    return this.parseResult(result);
  }

  async consume(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<PinAttemptState> {
    this.validate(key, limit);
    if (!Number.isInteger(windowSeconds) || windowSeconds <= 0) {
      throw new RangeError('PIN attempt window는 양의 정수 초여야 합니다.');
    }
    const redis = await this.redisClient();
    if (redis === null) return this.memory.consume(key, limit, windowSeconds);
    const result = await redis.eval(
      CONSUME_SCRIPT,
      1,
      this.redisKey(key),
      limit,
      windowSeconds,
    );
    return this.parseResult(result);
  }

  async clear(key: string): Promise<void> {
    if (key.trim().length === 0) throw new RangeError('PIN attempt key가 필요합니다.');
    const redis = await this.redisClient();
    if (redis === null) return this.memory.clear(key);
    await redis.del(this.redisKey(key));
  }

  async onModuleDestroy(): Promise<void> {
    const redis = this.redis;
    this.redis = undefined;
    if (redis === undefined) return;
    if (redis.status === 'wait' || redis.status === 'end') {
      redis.disconnect(false);
      return;
    }
    try {
      await redis.quit();
    } catch {
      redis.disconnect(false);
    }
  }

  private async redisClient(): Promise<Redis | null> {
    const redisUrl = this.config.get('REDIS_URL', { infer: true });
    if (redisUrl === undefined || redisUrl.trim().length === 0) return null;
    const redis = this.redis ?? this.createClient(redisUrl);
    this.redis = redis;
    if (redis.status === 'wait') await redis.connect();
    return redis;
  }

  private redisKey(key: string): string {
    return `${KEY_PREFIX}${key}`;
  }

  private parseResult(value: unknown): PinAttemptState {
    if (!Array.isArray(value) || value.length !== 3) {
      throw new Error('Redis PIN attempt 응답 형식이 유효하지 않습니다.');
    }
    const [rawCount, rawTtl, rawBlocked] = value.map(Number);
    if (![rawCount, rawTtl, rawBlocked].every(Number.isFinite)) {
      throw new Error('Redis PIN attempt 응답 값이 유효하지 않습니다.');
    }
    return {
      count: rawCount,
      blocked: rawBlocked === 1,
      retryAfterSeconds: Math.max(0, rawTtl),
    };
  }

  private validate(key: string, limit: number): void {
    if (key.trim().length === 0) throw new RangeError('PIN attempt key가 필요합니다.');
    if (!Number.isInteger(limit) || limit <= 0) {
      throw new RangeError('PIN attempt limit은 양의 정수여야 합니다.');
    }
  }
}
