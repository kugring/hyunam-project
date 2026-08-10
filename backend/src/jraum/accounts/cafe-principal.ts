import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { type Request } from 'express';

import type { PinSessionType } from './pin-session-token.service';

/** symbol 키라서 다른 미들웨어가 덮어쓸 수 없다. `auth-principal.ts`와 같은 방식이다. */
const CAFE_KEEPER_PRINCIPAL: unique symbol = Symbol('hyunam.cafe.keeper');
const PIN_SESSION_PRINCIPAL: unique symbol = Symbol('hyunam.cafe.pinSession');

export interface CafeKeeperPrincipal {
  readonly userId: bigint;
  readonly cafeAccountId: bigint;
}

export interface PinSessionPrincipal {
  readonly cafeAccountId: bigint;
  readonly type: PinSessionType;
  readonly tokenId: string;
}

type CafeRequest = Request & {
  [CAFE_KEEPER_PRINCIPAL]?: CafeKeeperPrincipal;
  [PIN_SESSION_PRINCIPAL]?: PinSessionPrincipal;
};

export function attachCafeKeeperPrincipal(request: Request, principal: CafeKeeperPrincipal): void {
  (request as CafeRequest)[CAFE_KEEPER_PRINCIPAL] = Object.freeze({ ...principal });
}

export function getCafeKeeperPrincipal(request: Request): CafeKeeperPrincipal | undefined {
  return (request as CafeRequest)[CAFE_KEEPER_PRINCIPAL];
}

export function requireCafeKeeperPrincipal(request: Request): CafeKeeperPrincipal {
  const principal = getCafeKeeperPrincipal(request);
  if (principal === undefined) {
    throw new UnauthorizedException('카페지기 principal이 없습니다.');
  }
  return principal;
}

export function attachPinSessionPrincipal(request: Request, principal: PinSessionPrincipal): void {
  (request as CafeRequest)[PIN_SESSION_PRINCIPAL] = Object.freeze({ ...principal });
}

export function getPinSessionPrincipal(request: Request): PinSessionPrincipal | undefined {
  return (request as CafeRequest)[PIN_SESSION_PRINCIPAL];
}

export function requirePinSessionPrincipal(request: Request): PinSessionPrincipal {
  const principal = getPinSessionPrincipal(request);
  if (principal === undefined) {
    throw new UnauthorizedException('PIN session principal이 없습니다.');
  }
  return principal;
}

export const CurrentCafeKeeper = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CafeKeeperPrincipal =>
    requireCafeKeeperPrincipal(context.switchToHttp().getRequest<Request>()),
);

export const CurrentPinSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): PinSessionPrincipal =>
    requirePinSessionPrincipal(context.switchToHttp().getRequest<Request>()),
);
