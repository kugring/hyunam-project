import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser, JwtPayload } from '../auth.types';

/**
 * 유효한 JWT를 검증하고 req.user(AuthUser)를 채운다.
 * 교회 권한 플래그(is_media_staff 등)는 DB에서 최신값을 로드 —
 * 토큰에 굳어 있는 게 아니라 관리자가 권한을 바꾸면 즉시 반영되게.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(req);
    if (!token) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '토큰 없음');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '토큰 무효');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.is_active) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '유저 없음/비활성');
    }

    const authUser: AuthUser = {
      id: user.id,
      role: user.role,
      am: payload.am,
      is_media_staff: user.is_media_staff,
      is_clergy: user.is_clergy,
      is_guest: user.is_guest,
      is_group_account: user.is_group_account,
    };
    (req as Request & { user: AuthUser }).user = authUser;
    return true;
  }

  private extractToken(req: Request): string | null {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) return auth.slice(7);
    return null;
  }
}
