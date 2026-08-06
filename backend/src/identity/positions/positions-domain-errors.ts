import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  ChurchPositionConflictError,
  ChurchPositionForbiddenError,
  ChurchPositionInputError,
  ChurchPositionNotFoundError,
} from './church-position.errors';

@Injectable()
export class PositionsDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: ChurchPositionInputError, status: HttpStatus.BAD_REQUEST },
      { error: ChurchPositionForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: ChurchPositionNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: ChurchPositionConflictError, status: HttpStatus.CONFLICT },
    ]);
  }
}
