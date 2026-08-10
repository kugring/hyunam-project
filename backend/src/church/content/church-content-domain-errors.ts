import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';
import { ChurchMediaSourceError } from './church-media.errors';

@Injectable()
export class ChurchContentDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: ChurchContentInputError, status: HttpStatus.BAD_REQUEST },
      { error: ChurchMediaSourceError, status: HttpStatus.BAD_REQUEST },
      { error: ChurchContentForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: ChurchContentNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: ChurchContentConflictError, status: HttpStatus.CONFLICT },
    ]);
  }
}
