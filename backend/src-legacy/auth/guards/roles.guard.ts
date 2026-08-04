import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthUser } from '../auth.types';

/** role 검사 (카페: CAFE_KEEPER 등). @Roles()가 없으면 통과. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;

    const user = context.switchToHttp().getRequest().user as AuthUser;
    if (!user || !roles.includes(user.role)) {
      throw new AppException(ResponseCode.FORBIDDEN, HttpStatus.FORBIDDEN, '권한 없음');
    }
    return true;
  }
}
