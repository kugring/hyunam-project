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
import {
  CatalogQueryService,
  JraumCatalogDomainErrorRegistration,
  MenuCatalogLifecycleService,
  MenusController,
  OptionGroupsController,
  OptionsController,
  PricingController,
  PricingQuoteService,
  PromotionsController,
} from './catalog';
import {
  JraumChargesDomainErrorRegistration,
  PointChargeQueryService,
  PointChargeRequestsController,
  PointChargeService,
} from './charges';
import {
  JraumLedgerDomainErrorRegistration,
  LedgerController,
  LedgerPostingService,
  LedgerQueryService,
  LedgerReconciliationService,
  WalletsController,
} from './ledger';
import {
  CafeOrderReadGuard,
  CashOrderRequestService,
  CashOrderRequestsController,
  JraumOrdersDomainErrorRegistration,
  OrderLifecycleService,
  OrderQueryService,
  OrdersController,
  PointOrderService,
} from './orders';
import { TtsCallService } from './tts';

@Module({
  imports: [IdentityModule, JwtModule.register({})],
  controllers: [
    CafeAccountsController,
    MenusController,
    OptionGroupsController,
    OptionsController,
    PromotionsController,
    PricingController,
    OrdersController,
    CashOrderRequestsController,
    PointChargeRequestsController,
    WalletsController,
    LedgerController,
  ],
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
    CatalogQueryService,
    JraumCatalogDomainErrorRegistration,
    PricingQuoteService,
    LedgerPostingService,
    LedgerReconciliationService,
    LedgerQueryService,
    JraumLedgerDomainErrorRegistration,
    PointChargeService,
    PointChargeQueryService,
    JraumChargesDomainErrorRegistration,
    PointOrderService,
    OrderLifecycleService,
    CashOrderRequestService,
    OrderQueryService,
    CafeOrderReadGuard,
    JraumOrdersDomainErrorRegistration,
    TtsCallService,
  ],
  exports: [
    CafeAccountLifecycleService,
    CafeAccountQueryService,
    CafeKeeperGuard,
    CafePinGuard,
    CafeAccountReadGuard,
    CafeOrderReadGuard,
    MenuCatalogLifecycleService,
    CatalogQueryService,
    PricingQuoteService,
    LedgerPostingService,
    LedgerReconciliationService,
    PointChargeService,
    PointOrderService,
    OrderLifecycleService,
    CashOrderRequestService,
    OrderQueryService,
    TtsCallService,
    PinAuthenticationService,
    PinCredentialService,
    PinSessionTokenService,
  ],
})
export class JraumModule {}
