import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  CatalogConflictError,
  CatalogInputError,
  CatalogNotFoundError,
  CatalogPermissionError,
  PricingUnavailableError,
  PromotionConfigurationError,
} from './catalog.errors';

@Injectable()
export class JraumCatalogDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: CatalogInputError, status: HttpStatus.BAD_REQUEST, code: 'CATALOG_INPUT_INVALID' },
      { error: CatalogPermissionError, status: HttpStatus.FORBIDDEN, code: 'CATALOG_FORBIDDEN' },
      { error: CatalogNotFoundError, status: HttpStatus.NOT_FOUND, code: 'CATALOG_NOT_FOUND' },
      { error: CatalogConflictError, status: HttpStatus.CONFLICT, code: 'CATALOG_CONFLICT' },
      {
        error: PromotionConfigurationError,
        status: HttpStatus.BAD_REQUEST,
        code: 'PROMOTION_CONFIGURATION_INVALID',
      },
      {
        error: PricingUnavailableError,
        status: HttpStatus.CONFLICT,
        code: 'PRICING_UNAVAILABLE',
      },
    ]);
  }
}
