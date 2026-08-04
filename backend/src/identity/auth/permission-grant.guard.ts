import { BadRequestException, type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { requireAuthPrincipal } from './auth-principal';
import {
  PERMISSION_REQUIREMENT_METADATA,
  type PermissionRequirement,
} from './permission.metadata';
import { PermissionGrantService } from './permission-grant.service';
import { globalPermissionScope, scopedPermissionScope } from './permission.types';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

@Injectable()
export class PermissionGrantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride<PermissionRequirement>(
      PERMISSION_REQUIREMENT_METADATA,
      [context.getHandler(), context.getClass()],
    );
    if (requirement === undefined) {
      throw new Error('PERMISSION_REQUIREMENT_MISSING');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);
    const scope =
      requirement.kind === 'GLOBAL'
        ? globalPermissionScope()
        : scopedPermissionScope(
            requirement.scopeType,
            this.routeId(request, requirement.routeParam),
          );

    await this.permissionGrantService.requireGrant(
      principal.userId,
      requirement.permissionCode,
      scope,
    );
    return true;
  }

  private routeId(request: Request, routeParam: string): bigint {
    const value = request.params[routeParam];
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(`유효하지 않은 route scope ID입니다: ${routeParam}`);
    }
    const id = BigInt(value);
    if (id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new BadRequestException(`유효하지 않은 route scope ID입니다: ${routeParam}`);
    }
    return id;
  }
}
