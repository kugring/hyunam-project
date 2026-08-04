import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import type { AppEnvironment } from '@/common/config';

import {
  CafeAccountLifecycleService,
  DEFAULT_PIN_CRYPTO_PROVIDER,
  PIN_ATTEMPT_STORE,
  PIN_CRYPTO_PROVIDER,
  PinAuthenticationService,
  PinCredentialService,
  PinSessionTokenService,
  RedisPinAttemptStore,
} from './accounts';
import { MenuCatalogLifecycleService, PricingQuoteService } from './catalog';
import { LedgerPostingService, LedgerReconciliationService } from './ledger';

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
    MenuCatalogLifecycleService,
    PricingQuoteService,
    LedgerPostingService,
    LedgerReconciliationService,
  ],
  exports: [
    CafeAccountLifecycleService,
    MenuCatalogLifecycleService,
    PricingQuoteService,
    LedgerPostingService,
    LedgerReconciliationService,
    PinAuthenticationService,
    PinCredentialService,
    PinSessionTokenService,
  ],
})
export class JraumModule {}
