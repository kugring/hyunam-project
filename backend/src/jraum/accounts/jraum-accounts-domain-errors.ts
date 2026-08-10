import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  CafeAccountConflictError,
  CafeAccountInputError,
  CafeAccountNotFoundError,
  CafeAccountOwnerUnavailableError,
  CafeAccountPinCollisionError,
} from './cafe-account.errors';
import {
  InvalidPinError,
  PinAuthenticationConfigurationError,
  PinAuthenticationUnavailableError,
} from './pin-authentication.errors';
import {
  PhoneRequiredForInitialPinError,
  PinCredentialConfigurationError,
  PinCredentialInputError,
} from './pin-credential.service';

@Injectable()
export class JraumAccountsDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: CafeAccountInputError, status: HttpStatus.BAD_REQUEST },
      { error: PhoneRequiredForInitialPinError, status: HttpStatus.BAD_REQUEST },
      { error: PinCredentialInputError, status: HttpStatus.BAD_REQUEST },
      { error: InvalidPinError, status: HttpStatus.UNAUTHORIZED },
      { error: PinAuthenticationConfigurationError, status: HttpStatus.INTERNAL_SERVER_ERROR },
      { error: PinCredentialConfigurationError, status: HttpStatus.INTERNAL_SERVER_ERROR },
      { error: PinAuthenticationUnavailableError, status: HttpStatus.CONFLICT },
      { error: CafeAccountNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: CafeAccountOwnerUnavailableError, status: HttpStatus.CONFLICT },
      { error: CafeAccountConflictError, status: HttpStatus.CONFLICT },
      { error: CafeAccountPinCollisionError, status: HttpStatus.CONFLICT },
    ]);
  }
}
