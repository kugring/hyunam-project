import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';

import { attachAuthPrincipal } from './auth-principal';
import { JwtTokenService } from './jwt-token.service';

const INVALID_AUTHENTICATION_MESSAGE = '유효하지 않은 인증 정보입니다.';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtTokenService: JwtTokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request.headers.authorization);
    const claims = this.verifyAccessToken(token);
    const userId = BigInt(claims.sub);
    const sessionId = BigInt(claims.sid);
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        user_id: userId,
        deleted_at: null,
        expires_at: { gt: new Date() },
        user: { deleted_at: null },
      },
      select: { id: true },
    });

    if (session === null) {
      throw this.invalidAuthentication();
    }

    attachAuthPrincipal(request, { userId, sessionId });
    return true;
  }

  private extractBearerToken(authorization: string | undefined): string {
    if (authorization === undefined) {
      throw this.invalidAuthentication();
    }

    const match = /^Bearer ([^\s,]+)$/i.exec(authorization);
    if (match === null) {
      throw this.invalidAuthentication();
    }

    return match[1];
  }

  private verifyAccessToken(token: string) {
    try {
      return this.jwtTokenService.verifyAccessToken(token);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw this.invalidAuthentication();
      }
      throw error;
    }
  }

  private invalidAuthentication(): UnauthorizedException {
    return new UnauthorizedException(INVALID_AUTHENTICATION_MESSAGE);
  }
}
