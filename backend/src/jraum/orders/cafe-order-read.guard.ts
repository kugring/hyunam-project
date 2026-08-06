import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { CafeAccountType } from '@prisma/client';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';
import { attachAuthPrincipal, JwtTokenService } from '@/identity/auth';

import {
  attachCafeKeeperPrincipal,
  attachPinSessionPrincipal,
} from '../accounts/cafe-principal';
import { PIN_SESSION_HEADER } from '../accounts/pin-session.metadata';
import { PinSessionTokenService } from '../accounts/pin-session-token.service';

const INVALID_AUTHENTICATION_MESSAGE = '유효하지 않은 인증 정보입니다.';
const FORBIDDEN_MESSAGE = '주문 조회 권한이 없습니다.';
const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

/**
 * 포인트 주문 PIN 세션이 주문의 cafe_account_id와 일치하거나, JWT 카페지기면 통과한다.
 * 현금 주문(cafe_account_id null)은 카페지지만 조회한다.
 */
@Injectable()
export class CafeOrderReadGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pinSessionTokens: PinSessionTokenService,
    private readonly jwtTokenService: JwtTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const orderId = readRouteId(request, 'id');

    const order = await this.prisma.cafeOrder.findFirst({
      where: { id: orderId, deleted_at: null },
      select: { id: true, cafe_account_id: true },
    });
    if (order === null) throw new ForbiddenException(FORBIDDEN_MESSAGE);

    const pinHeader = request.headers[PIN_SESSION_HEADER];
    if (typeof pinHeader === 'string' && order.cafe_account_id !== null) {
      try {
        const claims = this.pinSessionTokens.verify(pinHeader, 'point_order');
        if (claims.cafeAccountId === order.cafe_account_id) {
          const account = await this.prisma.cafeAccount.findFirst({
            where: { id: claims.cafeAccountId, deleted_at: null },
            select: { id: true },
          });
          if (account === null) throw new ForbiddenException(FORBIDDEN_MESSAGE);
          attachPinSessionPrincipal(request, {
            cafeAccountId: claims.cafeAccountId,
            type: claims.type,
            tokenId: claims.tokenId,
          });
          return true;
        }
      } catch {
        // JWT 카페지기 경로로 넘긴다.
      }
    }

    const token = extractBearerToken(request.headers.authorization);
    let userId: bigint;
    let sessionId: bigint;
    try {
      const claims = this.jwtTokenService.verifyAccessToken(token);
      userId = BigInt(claims.sub);
      sessionId = BigInt(claims.sid);
    } catch {
      throw new UnauthorizedException(INVALID_AUTHENTICATION_MESSAGE);
    }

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
    if (session === null) throw new UnauthorizedException(INVALID_AUTHENTICATION_MESSAGE);
    attachAuthPrincipal(request, { userId, sessionId });

    const keeper = await this.prisma.cafeAccount.findFirst({
      where: {
        account_type: CafeAccountType.USER,
        user_id: userId,
        is_keeper: true,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (keeper === null) throw new ForbiddenException(FORBIDDEN_MESSAGE);

    attachCafeKeeperPrincipal(request, {
      userId,
      cafeAccountId: keeper.id,
    });
    return true;
  }
}

function extractBearerToken(authorization: string | undefined): string {
  if (authorization === undefined) {
    throw new UnauthorizedException(INVALID_AUTHENTICATION_MESSAGE);
  }
  const match = /^Bearer ([^\s,]+)$/i.exec(authorization);
  if (match === null) {
    throw new UnauthorizedException(INVALID_AUTHENTICATION_MESSAGE);
  }
  return match[1];
}

function readRouteId(request: Request, routeParam: string): bigint {
  const value = request.params[routeParam];
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new UnauthorizedException(INVALID_AUTHENTICATION_MESSAGE);
  }
  const id = BigInt(value);
  if (id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new UnauthorizedException(INVALID_AUTHENTICATION_MESSAGE);
  }
  return id;
}
