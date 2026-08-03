import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { PointChargeStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

/**
 * 충전 타임아웃 (정책 §3.2): PENDING 충전이 POINT_CHARGE_TIMEOUT_MS(기본 1분)를
 * 넘기면 자동 DECLINED. 주기적으로 스캔(폴링).
 *
 * updateMany의 status=PENDING 조건으로 카페지기 승인과의 경합을 방지 —
 * 이미 처리된 건은 count 0이라 스킵.
 */
@Injectable()
export class ChargeTimeoutService {
  private readonly logger = new Logger(ChargeTimeoutService.name);
  private readonly timeoutMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    config: ConfigService,
  ) {
    this.timeoutMs = config.get<number>('POINT_CHARGE_TIMEOUT_MS', 60000);
  }

  @Interval(15000)
  async sweep(): Promise<void> {
    const cutoff = new Date(Date.now() - this.timeoutMs);
    const expired = await this.prisma.pointCharge.findMany({
      where: { status: PointChargeStatus.PENDING, created_at: { lt: cutoff } },
      select: { id: true, user_id: true },
    });
    for (const c of expired) {
      const res = await this.prisma.pointCharge.updateMany({
        where: { id: c.id, status: PointChargeStatus.PENDING },
        data: { status: PointChargeStatus.DECLINED, processed_at: new Date() },
      });
      if (res.count > 0) {
        this.realtime.pointChargeResolved(c.user_id, {
          charge_id: c.id,
          status: 'DECLINED',
          reason: 'TIMEOUT',
        });
      }
    }
    if (expired.length) this.logger.log(`충전 타임아웃 처리: ${expired.length}건`);
  }
}
