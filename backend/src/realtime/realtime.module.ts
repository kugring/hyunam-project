import { forwardRef, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { CashSessionService } from './cash-session.service';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeService } from './realtime.service';

/**
 * 실시간 모듈. RealtimeService를 export해 도메인 모듈이 브로드캐스트에 사용.
 * 게이트웨이가 현금 confirm 시 OrdersService를 호출하므로 OrdersModule을 forwardRef로 import
 * (OrdersModule도 RealtimeModule을 필요로 하는 순환 — 양쪽 forwardRef).
 */
@Module({
  imports: [AuthModule, forwardRef(() => OrdersModule)],
  providers: [RealtimeGateway, RealtimeService, CashSessionService],
  exports: [RealtimeService, CashSessionService],
})
export class RealtimeModule {}
