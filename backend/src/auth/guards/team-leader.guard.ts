import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../auth.types';

/**
 * 찬양팀 콘티·곡 관리(CRUD) 가드 (기술스펙 §6).
 * TeamMemberGuard 조건 + is_leader=true. 콘티/곡 관리는 팀장 전용 —
 * is_clergy 예외 없음(열람과 달리 관리는 소속 팀장만).
 */
@Injectable()
export class TeamLeaderGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const user = (req as Request & { user: AuthUser }).user;
    if (!user) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED);
    }

    const teamId = await this.resolveTeamId(req);
    if (!teamId) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '팀을 찾을 수 없음');
    }

    const member = await this.prisma.teamMember.findFirst({
      where: { team_id: teamId, user_id: user.id, is_active: true, is_leader: true },
    });
    if (!member) {
      throw new AppException(ResponseCode.TEAM_LEADER_ONLY, HttpStatus.FORBIDDEN, '팀장 전용');
    }
    return true;
  }

  private async resolveTeamId(req: Request): Promise<string | null> {
    const params = req.params as Record<string, string>;
    if (params.teamId) return params.teamId;
    if (params.id && req.path.includes('/teams/')) return params.id;
    const setlistId = params.setlistId ?? (req.path.includes('/setlists/') ? params.id : null);
    if (setlistId) {
      const setlist = await this.prisma.praiseSetlist.findUnique({
        where: { id: setlistId },
        select: { team_id: true },
      });
      return setlist?.team_id ?? null;
    }
    return null;
  }
}
