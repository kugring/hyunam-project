import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { AUTH_METHODS_KEY } from '../decorators/auth-method.decorator';
import { AuthMethod, AuthUser } from '../auth.types';

/** 인증방식(am) 허용 범위 검사 — 예: 포인트 주문은 pin만(기술스펙 §6). */
@Injectable()
export class AuthMethodGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const methods = this.reflector.getAllAndOverride<AuthMethod[]>(AUTH_METHODS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!methods || methods.length === 0) return true;

    const user = context.switchToHttp().getRequest().user as AuthUser;
    if (!user || !methods.includes(user.am)) {
      throw new AppException(ResponseCode.FORBIDDEN, HttpStatus.FORBIDDEN, '허용되지 않은 인증방식');
    }
    return true;
  }
}
