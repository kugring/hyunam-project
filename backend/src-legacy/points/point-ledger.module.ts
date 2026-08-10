import { Global, Module } from '@nestjs/common';
import { PointLedgerService } from './point-ledger.service';

/**
 * 원장 헬퍼를 전역 제공 — orders·points 양쪽이 순환 의존 없이 주입.
 */
@Global()
@Module({
  providers: [PointLedgerService],
  exports: [PointLedgerService],
})
export class PointLedgerModule {}
