import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { type Request } from 'express';

const AUTH_PRINCIPAL: unique symbol = Symbol('hyunam.auth.principal');

export interface AuthPrincipal {
  readonly userId: bigint;
  readonly sessionId: bigint;
}

type PrincipalRequest = Request & {
  [AUTH_PRINCIPAL]?: AuthPrincipal;
};

export function attachAuthPrincipal(request: Request, principal: AuthPrincipal): void {
  (request as PrincipalRequest)[AUTH_PRINCIPAL] = Object.freeze({ ...principal });
}

export function getAuthPrincipal(request: Request): AuthPrincipal | undefined {
  return (request as PrincipalRequest)[AUTH_PRINCIPAL];
}

export function requireAuthPrincipal(request: Request): AuthPrincipal {
  const principal = getAuthPrincipal(request);
  if (principal === undefined) {
    throw new UnauthorizedException('인증 principal이 없습니다.');
  }
  return principal;
}

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthPrincipal | undefined =>
    requireAuthPrincipal(context.switchToHttp().getRequest<Request>()),
);
