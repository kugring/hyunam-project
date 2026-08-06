import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import { PracticeInvariantError } from '../practice/practice.errors';
import {
  WorshipConflictError,
  WorshipForbiddenError,
  WorshipInputError,
  WorshipNotFoundError,
} from '../shared';

@Injectable()
export class WorshipDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: WorshipInputError, status: HttpStatus.BAD_REQUEST },
      { error: PracticeInvariantError, status: HttpStatus.BAD_REQUEST },
      { error: WorshipForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: WorshipNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: WorshipConflictError, status: HttpStatus.CONFLICT },
    ]);
  }
}
