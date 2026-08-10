import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  PointChargeConflictError,
  PointChargeInputError,
  PointChargeNotFoundError,
  PointChargePermissionError,
  PointChargeUnavailableError,
} from './point-charge.errors';

@Injectable()
export class JraumChargesDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      {
        error: PointChargeInputError,
        status: HttpStatus.BAD_REQUEST,
        code: 'POINT_CHARGE_INPUT_INVALID',
      },
      {
        error: PointChargePermissionError,
        status: HttpStatus.FORBIDDEN,
        code: 'POINT_CHARGE_FORBIDDEN',
      },
      {
        error: PointChargeNotFoundError,
        status: HttpStatus.NOT_FOUND,
        code: 'POINT_CHARGE_NOT_FOUND',
      },
      {
        error: PointChargeUnavailableError,
        status: HttpStatus.CONFLICT,
        code: 'POINT_CHARGE_UNAVAILABLE',
      },
      {
        error: PointChargeConflictError,
        status: HttpStatus.CONFLICT,
        code: 'POINT_CHARGE_CONFLICT',
      },
    ]);
  }
}
