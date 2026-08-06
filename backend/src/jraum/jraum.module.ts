import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import type { AppEnvironment } from '@/common/config';

import {
  CafeAccountLifecycleService,
  CafeKeeperGuard,
  CafePinGuard,
  DEFAULT_PIN_CRYPTO_PROVIDER,
  PIN_ATTEMPT_STORE,
  PIN_CRYPTO_PROVIDER,
  PinAuthenticationService,
  PinCredentialService,
  PinSessionTokenService,
  RedisPinAttemptStore,
} from './accounts';
import { MenuCatalogLifecycleService, PricingQuoteService } from './catalog';
import { PointChargeService } from './charges';
import { LedgerPostingService, LedgerReconciliationService } from './ledger';
import { CashOrderRequestService, OrderLifecycleService, PointOrderService } from './orders';
import { TtsCallService } from './tts';

@Module({
  imports: [JwtModule.register({})],
  providers: [
    { provide: PIN_CRYPTO_PROVIDER, useValue: DEFAULT_PIN_CRYPTO_PROVIDER },
    {
      provide: PIN_ATTEMPT_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnvironment, true>) => new RedisPinAttemptStore(config),
    },
    PinCredentialService,
    PinSessionTokenService,
    PinAuthenticationService,
    CafeAccountLifecycleService,
    CafeKeeperGuard,
    CafePinGuard,
    MenuCatalogLifecycleService,
    PricingQuoteService,
    LedgerPostingService,
    LedgerReconciliationService,
    PointChargeService,
    PointOrderService,
    OrderLifecycleService,
    CashOrderRequestService,
    TtsCallService,
  ],
  exports: [
    CafeAccountLifecycleService,
    CafeKeeperGuard,
    CafePinGuard,
    MenuCatalogLifecycleService,
    PricingQuoteService,
    LedgerPostingService,
    LedgerReconciliationService,
    PointChargeService,
    PointOrderService,
    OrderLifecycleService,
    CashOrderRequestService,
    TtsCallService,
    PinAuthenticationService,
    PinCredentialService,
    PinSessionTokenService,
  ],
})
export class JraumModule {}
