import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';
import { PermissionGrantService, requireAuthPrincipal } from '@/identity/auth';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  WORSHIP_LEADER_ROUTE_PARAM,
  type WorshipLeaderRequirement,
} from './worship-access.metadata';
import { readWorshipRouteId } from './worship-route-id';

const FORBIDDEN_MESSAGE = '인도자만 할 수 있습니다.';

/**
 * 쓰기 판정. `WorshipTeamMember.is_leader` 또는 `ORG_MANAGE`(GLOBAL·해당 WORSHIP scope).
 *
 * **직책 레벨 90+를 보지 않는다.** 정책 §10.4의 "고직책 열람 예외는 관리 권한을
 * 포함하지 않는다"를 지킨다. 열람은 `WorshipTeamAccessGuard`가 따로 본다.
 *
 * 콘티·편성은 URL에 팀 ID가 없어 부모를 타고 올라간다. 어디서 올라갈지는
 * `@RequireWorshipLeader(subject)`가 정한다.
 */
@Injectable()
export class WorshipLeaderGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride<WorshipLeaderRequirement>(
      WORSHIP_LEADER_ROUTE_PARAM,
      [context.getHandler(), context.getClass()],
    );
    if (requirement === undefined) {
      throw new Error('WORSHIP_LEADER_ROUTE_PARAM_MISSING');
    }

    const request = context.switchToHttp().getRequest<Request>();
    const principal = requireAuthPrincipal(request);
    const id = readWorshipRouteId(request, requirement.routeParam);
    const worshipTeamId = await this.resolveTeamId(requirement.subject, id);

    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: principal.userId,
      worshipTeamId,
    });
    if (!allowed) throw new ForbiddenException(FORBIDDEN_MESSAGE);
    return true;
  }

  private async resolveTeamId(
    subject: WorshipLeaderRequirement['subject'],
    id: bigint,
  ): Promise<bigint> {
    switch (subject) {
      case 'team':
        return id;
      case 'praise': {
        const praise = await this.prisma.praise.findFirst({
          where: { id, deleted_at: null },
          select: { worship_team_id: true },
        });
        if (praise === null) throw new NotFoundException('예배를 찾을 수 없습니다.');
        return praise.worship_team_id;
      }
      case 'setList': {
        const setList = await this.prisma.setList.findFirst({
          where: { id, deleted_at: null },
          select: { worship_team_id: true },
        });
        if (setList === null) throw new NotFoundException('콘티를 찾을 수 없습니다.');
        return setList.worship_team_id;
      }
      case 'lineup': {
        const lineup = await this.prisma.lineup.findFirst({
          where: { id, deleted_at: null },
          select: { praise: { select: { worship_team_id: true } } },
        });
        if (lineup === null) throw new NotFoundException('편성을 찾을 수 없습니다.');
        return lineup.praise.worship_team_id;
      }
      case 'cue': {
        const cue = await this.prisma.cue.findFirst({
          where: { id, deleted_at: null },
          select: { setList: { select: { worship_team_id: true } } },
        });
        if (cue === null) throw new NotFoundException('콘티 항목을 찾을 수 없습니다.');
        return cue.setList.worship_team_id;
      }
      default:
        throw new Error('WORSHIP_LEADER_SUBJECT_UNSUPPORTED');
    }
  }
}
