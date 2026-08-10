import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { type Request } from 'express';

import { type AppEnvironment, validateEnvironment } from '@/common/config';
import { PrismaService } from '@/common/database';

import { getAuthPrincipal } from './auth-principal';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtTokenService } from './jwt-token.service';
import { RefreshTokenHasher } from './refresh-token-hasher';

const ACCESS_SECRET = 'access-secret-that-is-at-least-32-characters-long';
const REFRESH_SECRET = 'refresh-secret-that-is-at-least-32-characters-long';

function createHarness(authorization?: string) {
  const request = {
    headers: authorization === undefined ? {} : { authorization },
  } as Request;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const userSession = { findFirst: jest.fn().mockResolvedValue({ id: 9n }) };
  const prisma = { userSession } as unknown as PrismaService;
  const config = new ConfigService<AppEnvironment, true>(
    validateEnvironment({
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: ACCESS_SECRET,
      JWT_REFRESH_SECRET: REFRESH_SECRET,
    }),
  );
  const jwtTokenService = new JwtTokenService(
    new JwtService(),
    config,
    new RefreshTokenHasher(),
  );
  const guard = new JwtAuthGuard(jwtTokenService, prisma);

  return { guard, context, request, userSession, jwtTokenService };
}

describe('JwtAuthGuard', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-04T02:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('access JWT와 활성 User·session을 확인하고 최소 principal을 붙인다', async () => {
    const initial = createHarness();
    const pair = initial.jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    const { guard, context, request, userSession } = createHarness(`Bearer ${pair.accessToken}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(userSession.findFirst).toHaveBeenCalledWith({
      where: {
        id: 9n,
        user_id: 1n,
        deleted_at: null,
        expires_at: { gt: new Date('2026-08-04T02:00:00.000Z') },
        user: { deleted_at: null },
      },
      select: { id: true },
    });
    expect(getAuthPrincipal(request)).toEqual({ userId: 1n, sessionId: 9n });
  });

  it.each([undefined, '', 'Basic abc', 'Bearer', 'Bearer a b', 'Bearer a,b']) (
    '잘못된 Authorization header %p를 DB 조회 전에 거부한다',
    async (authorization) => {
      const { guard, context, userSession } = createHarness(authorization);

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      expect(userSession.findFirst).not.toHaveBeenCalled();
    },
  );

  it('refresh token은 Bearer로 전달해도 access 인증에 사용하지 못한다', async () => {
    const initial = createHarness();
    const pair = initial.jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    const { guard, context, userSession } = createHarness(`Bearer ${pair.refreshToken}`);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    expect(userSession.findFirst).not.toHaveBeenCalled();
  });

  it('JWT가 만료되면 DB 조회 전에 거부한다', async () => {
    const initial = createHarness();
    const pair = initial.jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    jest.setSystemTime(new Date('2026-08-04T02:16:00.000Z'));
    const { guard, context, userSession } = createHarness(`Bearer ${pair.accessToken}`);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    expect(userSession.findFirst).not.toHaveBeenCalled();
  });

  it('삭제·만료 session 또는 삭제 User로 조회 결과가 없으면 거부한다', async () => {
    const initial = createHarness();
    const pair = initial.jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    const { guard, context, request, userSession } = createHarness(`Bearer ${pair.accessToken}`);
    userSession.findFirst.mockResolvedValueOnce(null);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    expect(getAuthPrincipal(request)).toBeUndefined();
  });

  it('DB 오류는 인증 실패로 바꾸지 않는다', async () => {
    const initial = createHarness();
    const pair = initial.jwtTokenService.issueTokenPair({ userId: 1n, sessionId: 9n });
    const { guard, context, userSession } = createHarness(`Bearer ${pair.accessToken}`);
    userSession.findFirst.mockRejectedValueOnce(new Error('database unavailable'));

    await expect(guard.canActivate(context)).rejects.toThrow('database unavailable');
  });
});
