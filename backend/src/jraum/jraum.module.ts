import { Module } from '@nestjs/common';

import {
  CafeAccountLifecycleService,
  DEFAULT_PIN_CRYPTO_PROVIDER,
  PIN_CRYPTO_PROVIDER,
  PinCredentialService,
} from './accounts';

@Module({
  providers: [
    { provide: PIN_CRYPTO_PROVIDER, useValue: DEFAULT_PIN_CRYPTO_PROVIDER },
    PinCredentialService,
    CafeAccountLifecycleService,
  ],
  exports: [CafeAccountLifecycleService, PinCredentialService],
})
export class JraumModule {}
