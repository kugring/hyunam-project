import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { AuthUser } from '../auth.types';

/** 공지 관리 (정책 §교회 2): is_media_staff | is_clergy | CAFE_KEEPER. */
@Injectable()
export class NoticeManagerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest().user as AuthUser;
    if (
      user &&
      (user.is_media_staff || user.is_clergy || user.role === Role.CAFE_KEEPER)
    ) {
      return true;
    }
    throw new AppException(ResponseCode.FORBIDDEN, HttpStatus.FORBIDDEN, '공지 관리 권한 없음');
  }
}
