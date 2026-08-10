import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  PermissionGrantConflictError,
  PermissionGrantForbiddenError,
  PermissionGrantInputError,
  PermissionGrantNotFoundError,
  PermissionGrantScopeUnavailableError,
} from './permission-grant.errors';

@Injectable()
export class PermissionGrantsDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: PermissionGrantInputError, status: HttpStatus.BAD_REQUEST },
      { error: PermissionGrantForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: PermissionGrantNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: PermissionGrantConflictError, status: HttpStatus.CONFLICT },
      { error: PermissionGrantScopeUnavailableError, status: HttpStatus.BAD_REQUEST },
    ]);
  }
}
