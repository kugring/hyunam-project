import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CafeAccountType } from '@prisma/client';
import { type Request } from 'express';

import type { PrismaService } from '@/common/database';
import { attachAuthPrincipal } from '@/identity/auth';

import { CafeKeeperGuard } from './cafe-keeper.guard';
import { CafePinGuard } from './cafe-pin.guard';
import { getCafeKeeperPrincipal, getPinSessionPrincipal } from './cafe-principal';
import { PIN_SESSION_HEADER } from './pin-session.metadata';
import { PinSessionTokenError, type PinSessionTokenService } from './pin-session-token.service';

function contextWith(headers: Record<string, unknown> = {}, principal = true) {
  const request = { headers, params: {} } as unknown as Request;
  if (principal) attachAuthPrincipal(request, { userId: 41n, sessionId: 7n });
  const handler = (): void => undefined;
  class Controller {}
  const context = {
    getHandler: () => handler,
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

function prismaWith(account: { id: bigint } | null) {
  const findFirst = jest.fn().mockResolvedValue(account);
  return { prisma: { cafeAccount: { findFirst } } as unknown as PrismaService, findFirst };
}

describe('CafeKeeperGuard', () => {
  it('활성 개인 계정이 카페지기면 principal을 붙인다', async () => {
    const { prisma, findFirst } = prismaWith({ id: 9n });
    const { context, request } = contextWith();

    await expect(new CafeKeeperGuard(prisma).canActivate(context)).resolves.toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        account_type: CafeAccountType.USER,
        user_id: 41n,
        is_keeper: true,
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(getCafeKeeperPrincipal(request)).toEqual({ userId: 41n, cafeAccountId: 9n });
  });

  it('카페지기 계정이 없으면 403이며 존재 여부를 구분하지 않는다', async () => {
    const { prisma } = prismaWith(null);
    const { context, request } = contextWith();

    await expect(new CafeKeeperGuard(prisma).canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(getCafeKeeperPrincipal(request)).toBeUndefined();
  });

  it('JWT principal이 없으면 401이며 DB를 보지 않는다', async () => {
    const { prisma, findFirst } = prismaWith({ id: 9n });
    const { context } = contextWith({}, false);

    await expect(new CafeKeeperGuard(prisma).canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(findFirst).not.toHaveBeenCalled();
  });
});

describe('CafePinGuard', () => {
  function guardWith(
    requiredType: string | undefined,
    account: { id: bigint } | null,
    verify: jest.Mock,
  ) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(requiredType),
    } as unknown as Reflector;
    const tokens = { verify } as unknown as PinSessionTokenService;
    const { prisma, findFirst } = prismaWith(account);
    return { guard: new CafePinGuard(reflector, tokens, prisma), findFirst };
  }

  it('요구 종류와 맞는 session이면 principal을 붙인다', async () => {
    const verify = jest
      .fn()
      .mockReturnValue({ cafeAccountId: 12n, type: 'point_order', tokenId: 'jti-1' });
    const { guard, findFirst } = guardWith('point_order', { id: 12n }, verify);
    const { context, request } = contextWith({ [PIN_SESSION_HEADER]: 'token-a' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verify).toHaveBeenCalledWith('token-a', 'point_order');
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 12n, deleted_at: null },
      select: { id: true },
    });
    expect(getPinSessionPrincipal(request)).toEqual({
      cafeAccountId: 12n,
      type: 'point_order',
      tokenId: 'jti-1',
    });
  });

  it('metadata가 없는 라우트를 통과시키지 않는다', async () => {
    const verify = jest.fn();
    const { guard } = guardWith(undefined, { id: 12n }, verify);
    const { context } = contextWith({ [PIN_SESSION_HEADER]: 'token-a' });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(verify).not.toHaveBeenCalled();
  });

  it('헤더가 없거나 배열이면 401이다', async () => {
    const verify = jest.fn();
    for (const headers of [{}, { [PIN_SESSION_HEADER]: ['a', 'b'] }]) {
      const { guard } = guardWith('point_order', { id: 12n }, verify);
      const { context } = contextWith(headers);

      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    }
    expect(verify).not.toHaveBeenCalled();
  });

  it('token 검증 실패를 401로 정규화한다', async () => {
    const verify = jest.fn().mockImplementation(() => {
      throw new PinSessionTokenError('만료');
    });
    const { guard, findFirst } = guardWith('pin_setup', { id: 12n }, verify);
    const { context } = contextWith({ [PIN_SESSION_HEADER]: 'token-a' });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('token이 살아 있어도 계정이 삭제됐으면 401이다', async () => {
    const verify = jest
      .fn()
      .mockReturnValue({ cafeAccountId: 12n, type: 'point_order', tokenId: 'jti-1' });
    const { guard } = guardWith('point_order', null, verify);
    const { context, request } = contextWith({ [PIN_SESSION_HEADER]: 'token-a' });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(getPinSessionPrincipal(request)).toBeUndefined();
  });

  it('JWT principal 없이도 동작한다. 키오스크는 로그인하지 않는다', async () => {
    const verify = jest
      .fn()
      .mockReturnValue({ cafeAccountId: 12n, type: 'point_order', tokenId: 'jti-1' });
    const { guard } = guardWith('point_order', { id: 12n }, verify);
    const { context } = contextWith({ [PIN_SESSION_HEADER]: 'token-a' }, false);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
