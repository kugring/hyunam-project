import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { PrismaService } from '@/common/database';

import { attachPinSessionPrincipal } from './cafe-principal';
import { PIN_SESSION_HEADER, PIN_SESSION_REQUIREMENT_METADATA } from './pin-session.metadata';
import { type PinSessionType, PinSessionTokenService } from './pin-session-token.service';

const INVALID_SESSION_MESSAGE = '유효하지 않은 PIN session입니다.';

/**
 * PIN 자체는 `verify-pin` 본문에서 `PinAuthenticationService`가 검증하고 시도 제한도 거기서 건다.
 * 이 Guard는 그 결과로 발급된 session token을 지킨다.
 */
@Injectable()
export class CafePinGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly pinSessionTokens: PinSessionTokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredType = this.reflector.getAllAndOverride<PinSessionType | undefined>(
      PIN_SESSION_REQUIREMENT_METADATA,
      [context.getHandler(), context.getClass()],
    );

    // metadata를 붙이지 않은 라우트를 통과시키지 않는다.
    if (requiredType === undefined) throw new UnauthorizedException(INVALID_SESSION_MESSAGE);

    const request = context.switchToHttp().getRequest<Request>();
    const claims = this.verify(request.headers[PIN_SESSION_HEADER], requiredType);

    // token은 10분 산다. 그 사이 계정이 삭제될 수 있어 지금 상태를 다시 본다.
    const account = await this.prisma.cafeAccount.findFirst({
      where: { id: claims.cafeAccountId, deleted_at: null },
      select: { id: true },
    });
    if (account === null) throw new UnauthorizedException(INVALID_SESSION_MESSAGE);

    attachPinSessionPrincipal(request, {
      cafeAccountId: claims.cafeAccountId,
      type: claims.type,
      tokenId: claims.tokenId,
    });
    return true;
  }

  private verify(raw: unknown, requiredType: PinSessionType) {
    // 헤더가 두 번 오면 express가 배열을 준다. 어느 쪽이 의도인지 알 수 없다.
    if (typeof raw !== 'string') throw new UnauthorizedException(INVALID_SESSION_MESSAGE);

    try {
      return this.pinSessionTokens.verify(raw, requiredType);
    } catch {
      throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }
  }
}
