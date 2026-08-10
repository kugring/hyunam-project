import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { requireAuthPrincipal } from './auth-principal';
import {
  ORGANIZATION_REQUIREMENT_METADATA,
  type OrganizationRequirement,
} from './permission.metadata';
import { PermissionGrantService } from './permission-grant.service';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

@Injectable()
export class OrganizationScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride<OrganizationRequirement>(
      ORGANIZATION_REQUIREMENT_METADATA,
      [context.getHandler(), context.getClass()],
    );
    if (requirement === undefined) {
      throw new Error('ORGANIZATION_REQUIREMENT_MISSING');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);
    const allowed =
      requirement.kind === 'CREATE'
        ? await this.permissionGrantService.hasOrganizationCreationGrant(principal.userId)
        : await this.permissionGrantService.hasOrganizationManagementGrant(
            principal.userId,
            requirement.scopeType,
            this.routeId(request, requirement.routeParam),
          );

    if (!allowed) {
      throw new ForbiddenException('요청한 조직 범위에 대한 관리 권한이 없습니다.');
    }
    return true;
  }

  private routeId(request: Request, routeParam: string): bigint {
    const value = request.params[routeParam];
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(`유효하지 않은 조직 route ID입니다: ${routeParam}`);
    }
    const id = BigInt(value);
    if (id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new BadRequestException(`유효하지 않은 조직 route ID입니다: ${routeParam}`);
    }
    return id;
  }
}
