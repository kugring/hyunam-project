import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';
import type { ComputedLine } from '../orders/orders.service';

export interface CashSession {
  session_id: string;
  user_id: string; // 게스트 공용 계정 또는 회원
  call_name?: string;
  total_price: number;
  lines: ComputedLine[]; // 서버가 재계산한 라인 스냅샷
  created_at: number;
}

/**
 * 현금 결제 대기 세션 — Redis TTL 저장 (결정 16A).
 * cash:request 시 생성, cash:confirm 시 소비→Order 생성(OrdersService가 처리, TODO),
 * 타임아웃은 Redis TTL로 자동 폐기.
 */
@Injectable()
export class CashSessionService {
  private readonly ttlMs: number;

  constructor(
    private readonly redis: RedisService,
    config: ConfigService,
  ) {
    this.ttlMs = config.get<number>('CASH_ORDER_TIMEOUT_MS', 300000);
  }

  private key(sessionId: string): string {
    return `cash:session:${sessionId}`;
  }

  async create(session: CashSession): Promise<void> {
    await this.redis.setJson(this.key(session.session_id), session, this.ttlMs);
  }

  async get(sessionId: string): Promise<CashSession | null> {
    return this.redis.getJson<CashSession>(this.key(sessionId));
  }

  /** 소비(1회성) — 없으면 null. 중복 confirm 방지에 사용. */
  async consume(sessionId: string): Promise<CashSession | null> {
    const s = await this.get(sessionId);
    if (s) await this.redis.del(this.key(sessionId));
    return s;
  }
}
