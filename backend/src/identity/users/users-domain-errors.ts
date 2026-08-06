import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  UserAccountLifecycleConflictError,
  UserAccountLifecycleForbiddenError,
  UserAccountLifecycleInputError,
  UserAccountLifecycleNotFoundError,
} from './user-account-lifecycle.errors';

/** User lifecycle 도메인 오류를 HTTP 매핑에 등록한다. */
@Injectable()
export class UsersDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: UserAccountLifecycleInputError, status: HttpStatus.BAD_REQUEST },
      { error: UserAccountLifecycleForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: UserAccountLifecycleNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: UserAccountLifecycleConflictError, status: HttpStatus.CONFLICT },
    ]);
  }
}
