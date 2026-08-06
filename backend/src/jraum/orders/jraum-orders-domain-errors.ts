import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  OrderConcurrencyError,
  OrderConflictError,
  OrderInputError,
  OrderNotFoundError,
  OrderPermissionError,
  OrderStateConflictError,
  OrderUnavailableError,
} from './order.errors';

@Injectable()
export class JraumOrdersDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: OrderInputError, status: HttpStatus.BAD_REQUEST, code: 'ORDER_INPUT_INVALID' },
      { error: OrderPermissionError, status: HttpStatus.FORBIDDEN, code: 'ORDER_FORBIDDEN' },
      { error: OrderNotFoundError, status: HttpStatus.NOT_FOUND, code: 'ORDER_NOT_FOUND' },
      { error: OrderUnavailableError, status: HttpStatus.CONFLICT, code: 'ORDER_UNAVAILABLE' },
      { error: OrderConflictError, status: HttpStatus.CONFLICT, code: 'ORDER_CONFLICT' },
      { error: OrderConcurrencyError, status: HttpStatus.CONFLICT, code: 'ORDER_CONCURRENCY' },
      {
        error: OrderStateConflictError,
        status: HttpStatus.CONFLICT,
        code: 'ORDER_STATE_CONFLICT',
      },
    ]);
  }
}
