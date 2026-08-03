import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { AuthUser } from '../auth.types';

/**
 * 교회 미디어 관리 권한 — is_media_staff 또는 is_clergy (기술스펙 §6).
 * 예배자료·공지 관리, 팀·부서 생성 진입점.
 */
@Injectable()
export class MediaStaffGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest().user as AuthUser;
    if (!user || !(user.is_media_staff || user.is_clergy)) {
      throw new AppException(ResponseCode.FORBIDDEN, HttpStatus.FORBIDDEN, '미디어 스태프 전용');
    }
    return true;
  }
}
