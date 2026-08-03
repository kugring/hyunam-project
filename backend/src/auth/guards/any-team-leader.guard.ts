import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../auth.types';

/**
 * 곡 라이브러리 관리 (정책 §교회 4.3): 아무 팀이든 팀장이면 가능(전역 라이브러리).
 */
@Injectable()
export class AnyTeamLeaderGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const user = context.switchToHttp().getRequest().user as AuthUser;
    if (!user) throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED);
    const leader = await this.prisma.teamMember.findFirst({
      where: { user_id: user.id, is_leader: true, is_active: true },
    });
    if (leader) return true;
    throw new AppException(ResponseCode.TEAM_LEADER_ONLY, HttpStatus.FORBIDDEN, '팀장 전용');
  }
}
