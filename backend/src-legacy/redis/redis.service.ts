import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Redis 래퍼 — 현금 결제 대기 세션 저장소(TTL 기반, 결정 16A).
 * 골격 단계: 연결 실패해도 부팅되게(lazyConnect + 경고).
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;

  constructor(private readonly config: ConfigService) {
    this.client = new Redis(this.config.get<string>('REDIS_URL', 'redis://localhost:6379'), {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });
    this.client.on('error', (e) => this.logger.warn(`Redis: ${e.message}`));
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();
      this.logger.log('Redis 연결됨');
    } catch (e) {
      this.logger.warn(`Redis 연결 실패 — 준비되면 재시도: ${(e as Error).message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }

  /** JSON 값을 TTL(ms)과 함께 저장 */
  async setJson(key: string, value: unknown, ttlMs: number): Promise<void> {
    await this.client.set(key, JSON.stringify(value), 'PX', ttlMs);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  /** 카운터 증가 + 첫 증가 시 TTL 설정 (시도 잠금용). 새 카운트 반환. */
  async incrWithTtl(key: string, ttlMs: number): Promise<number> {
    const count = await this.client.incr(key);
    if (count === 1) await this.client.pexpire(key, ttlMs);
    return count;
  }

  async getNumber(key: string): Promise<number> {
    const raw = await this.client.get(key);
    return raw ? Number(raw) : 0;
  }
}
