import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService, requireAuthPrincipal } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { WORSHIP_TEAM_ACCESS_ROUTE_PARAM } from './worship-access.metadata';
import { readWorshipRouteId } from './worship-route-id';

const FORBIDDEN_MESSAGE = '찬양팀 열람 권한이 없습니다.';

/**
 * 열람 판정. 활성 구성원 · `MEDIA_VIEW`/`ORG_MANAGE` 위임 · 직책 레벨 90+ 중 하나.
 *
 * 성가대 통합(D-1)으로 구 `PraiseAccessGuard`·`ChoirAccessGuard` 두 갈래가 하나가 되었다.
 */
@Injectable()
export class WorshipTeamAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const routeParam = this.reflector.getAllAndOverride<string>(
      WORSHIP_TEAM_ACCESS_ROUTE_PARAM,
      [context.getHandler(), context.getClass()],
    );
    if (routeParam === undefined) {
      throw new Error('WORSHIP_TEAM_ACCESS_ROUTE_PARAM_MISSING');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);

    const allowed = await canAccessWorshipTeam({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: principal.userId,
      worshipTeamId: readWorshipRouteId(request, routeParam),
    });
    if (!allowed) throw new ForbiddenException(FORBIDDEN_MESSAGE);
    return true;
  }
}
