import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  SessionRoleConflictError,
  SessionRoleForbiddenError,
  SessionRoleInputError,
  SessionRoleNotFoundError,
} from './teams/session-role.errors';

@Injectable()
export class WorshipDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: SessionRoleInputError, status: HttpStatus.BAD_REQUEST },
      { error: SessionRoleForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: SessionRoleNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: SessionRoleConflictError, status: HttpStatus.CONFLICT },
    ]);
  }
}
