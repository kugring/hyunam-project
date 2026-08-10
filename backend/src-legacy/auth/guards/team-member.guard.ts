import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../auth.types';

/**
 * 찬양팀 콘티·곡 열람 가드 (기술스펙 §6).
 * - is_clergy면 소속 무관 통과.
 * - 아니면 경로의 team_id (또는 setlist_id로 역참조한 team_id)에 대해
 *   TeamMember(user_id, team_id, is_active=true) 존재해야 함.
 */
@Injectable()
export class TeamMemberGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const user = (req as Request & { user: AuthUser }).user;
    if (!user) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED);
    }
    if (user.is_clergy) return true;

    const teamId = await this.resolveTeamId(req);
    if (!teamId) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '팀을 찾을 수 없음');
    }

    const member = await this.prisma.teamMember.findFirst({
      where: { team_id: teamId, user_id: user.id, is_active: true },
    });
    if (!member) {
      throw new AppException(ResponseCode.TEAM_MEMBER_ONLY, HttpStatus.FORBIDDEN, '팀원 전용');
    }
    (req as Request & { teamMember: unknown }).teamMember = member;
    return true;
  }

  protected async resolveTeamId(req: Request): Promise<string | null> {
    const params = req.params as Record<string, string>;
    if (params.teamId) return params.teamId;
    if (params.id && req.path.includes('/teams/')) return params.id;
    // setlist 경로 역참조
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
