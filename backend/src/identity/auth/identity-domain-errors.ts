import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';
import {
  CurrentPositionUnavailableError,
  DefaultMemberPositionUnavailableError,
  OAuthAccountDeletedError,
  UserDeletedError,
} from '@/identity/users';

/** identity 도메인 오류를 HTTP 매핑에 등록한다. */
@Injectable()
export class IdentityDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: UserDeletedError, status: HttpStatus.FORBIDDEN },
      { error: OAuthAccountDeletedError, status: HttpStatus.FORBIDDEN },
      { error: CurrentPositionUnavailableError, status: HttpStatus.FORBIDDEN },
      {
        error: DefaultMemberPositionUnavailableError,
        status: HttpStatus.SERVICE_UNAVAILABLE,
      },
    ]);
  }
}
