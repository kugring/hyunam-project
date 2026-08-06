import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';
import { PermissionGrantService, requireAuthPrincipal } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { PRAISE_ACCESS_ROUTE_PARAM } from './worship-access.metadata';
import { canAccessWorshipOrganization } from './worship-org-access';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const FORBIDDEN_MESSAGE = '찬양팀 열람 권한이 없습니다.';

@Injectable()
export class PraiseAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const routeParam = this.reflector.getAllAndOverride<string>(PRAISE_ACCESS_ROUTE_PARAM, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (routeParam === undefined) {
      throw new Error('PRAISE_ACCESS_ROUTE_PARAM_MISSING');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);
    const organizationId = readRouteId(request, routeParam);

    const allowed = await canAccessWorshipOrganization({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: principal.userId,
      kind: 'praise',
      organizationId,
    });
    if (!allowed) throw new ForbiddenException(FORBIDDEN_MESSAGE);
    return true;
  }
}

function readRouteId(request: Request, routeParam: string): bigint {
  const value = request.params[routeParam];
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new BadRequestException(`유효하지 않은 찬양팀 route ID입니다: ${routeParam}`);
  }
  const id = BigInt(value);
  if (id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new BadRequestException(`유효하지 않은 찬양팀 route ID입니다: ${routeParam}`);
  }
  return id;
}
