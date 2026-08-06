import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import type { AppEnvironment } from '@/common/config';
import { IdentityModule } from '@/identity';

import {
  CafeAccountLifecycleService,
  CafeAccountQueryService,
  CafeAccountReadGuard,
  CafeAccountsController,
  CafeKeeperGuard,
  CafePinGuard,
  DEFAULT_PIN_CRYPTO_PROVIDER,
  JraumAccountsDomainErrorRegistration,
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
  imports: [IdentityModule, JwtModule.register({})],
  controllers: [CafeAccountsController],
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
    CafeAccountQueryService,
    CafeKeeperGuard,
    CafePinGuard,
    CafeAccountReadGuard,
    JraumAccountsDomainErrorRegistration,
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
    CafeAccountQueryService,
    CafeKeeperGuard,
    CafePinGuard,
    CafeAccountReadGuard,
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
