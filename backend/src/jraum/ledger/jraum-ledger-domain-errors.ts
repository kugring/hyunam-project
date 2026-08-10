import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  InsufficientWalletBalanceError,
  LedgerAlreadyReversedError,
  LedgerConcurrencyError,
  LedgerConflictError,
  LedgerInputError,
  LedgerNotFoundError,
  LedgerUnavailableError,
} from './ledger.errors';

@Injectable()
export class JraumLedgerDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: LedgerInputError, status: HttpStatus.BAD_REQUEST, code: 'LEDGER_INPUT_INVALID' },
      { error: LedgerNotFoundError, status: HttpStatus.NOT_FOUND, code: 'LEDGER_NOT_FOUND' },
      { error: LedgerUnavailableError, status: HttpStatus.CONFLICT, code: 'LEDGER_UNAVAILABLE' },
      { error: LedgerConflictError, status: HttpStatus.CONFLICT, code: 'LEDGER_CONFLICT' },
      { error: LedgerConcurrencyError, status: HttpStatus.CONFLICT, code: 'LEDGER_CONCURRENCY' },
      {
        error: InsufficientWalletBalanceError,
        status: HttpStatus.CONFLICT,
        code: 'LEDGER_INSUFFICIENT_BALANCE',
      },
      {
        error: LedgerAlreadyReversedError,
        status: HttpStatus.CONFLICT,
        code: 'LEDGER_ALREADY_REVERSED',
      },
    ]);
  }
}
