import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';

/**
 * PIN/비밀번호 시도 잠금 (정책 §4.2, 결정 14A).
 * 매칭된 유저 기준 5회/1분. Redis 카운터(키당 TTL)로 구현 —
 * 다중 인스턴스에서도 일관되게 잠금(인메모리였다면 우회 가능).
 */
@Injectable()
export class PinLockService {
  private readonly maxAttempts: number;
  private readonly lockMs: number;

  constructor(
    private readonly redis: RedisService,
    config: ConfigService,
  ) {
    this.maxAttempts = config.get<number>('AUTH_MAX_ATTEMPTS', 5);
    this.lockMs = config.get<number>('AUTH_LOCK_MS', 60000);
  }

  private key(userId: string): string {
    return `pinlock:${userId}`;
  }

  async isLocked(userId: string): Promise<boolean> {
    const count = await this.redis.getNumber(this.key(userId));
    return count >= this.maxAttempts;
  }

  async recordFailure(userId: string): Promise<void> {
    await this.redis.incrWithTtl(this.key(userId), this.lockMs);
  }

  async reset(userId: string): Promise<void> {
    await this.redis.del(this.key(userId));
  }
}
