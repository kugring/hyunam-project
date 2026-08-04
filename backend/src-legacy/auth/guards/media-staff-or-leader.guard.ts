import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../auth.types';

/**
 * 교회 파일 업로드 권한 (기술스펙 §4.6): is_media_staff | is_clergy | 아무 팀의 팀장.
 * 예배자료(미디어/교역자)와 코드악보(팀장) 업로드를 함께 커버.
 */
@Injectable()
export class MediaStaffOrLeaderGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const user = context.switchToHttp().getRequest().user as AuthUser;
    if (!user) throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED);
    if (user.is_media_staff || user.is_clergy) return true;

    const leader = await this.prisma.teamMember.findFirst({
      where: { user_id: user.id, is_leader: true, is_active: true },
    });
    if (leader) return true;
    throw new AppException(ResponseCode.FORBIDDEN, HttpStatus.FORBIDDEN, '업로드 권한 없음');
  }
}
