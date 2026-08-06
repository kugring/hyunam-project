import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { OAuthProvider } from '@prisma/client';

import type { AppEnvironment } from '@/common/config';
import type { UserOAuthAccountService } from '@/identity/users';

import { AuthController } from './auth.controller';
import type { AuthMeService } from './auth-me.service';
import { attachAuthPrincipal } from './auth-principal';
import type { OAuthProviderAdapterService } from './oauth-provider-adapter.service';
import { createOAuthState } from './oauth-state';
import { OAUTH_STATE_COOKIE } from './oauth-state-cookie';
import type { UserSessionService } from './user-session.service';

describe('AuthController', () => {
  const accessExpiresAt = new Date(Date.now() + 900_000);
  const tokenPair = {
    accessToken: 'access',
    refreshToken: 'refresh',
    refreshTokenHash: 'hash',
    accessExpiresAt,
    refreshExpiresAt: new Date(Date.now() + 86_400_000),
  };

  function controller(overrides: {
    oauth?: Partial<OAuthProviderAdapterService>;
    sessions?: Partial<UserSessionService>;
    oauthAccounts?: Partial<UserOAuthAccountService>;
    me?: Partial<AuthMeService>;
    redirect?: string;
  } = {}) {
    return new AuthController(
      {
        buildAuthorizationUrl: jest.fn().mockReturnValue('https://provider.example/auth'),
        completeAuthorization: jest.fn().mockResolvedValue({
          provider: OAuthProvider.KAKAO,
          providerAccountId: 'p1',
          name: '홍',
          nickname: null,
          email: null,
        }),
        ...overrides.oauth,
      } as OAuthProviderAdapterService,
      {
        resolveOrCreate: jest.fn().mockResolvedValue({ userId: 41n }),
        ...overrides.oauthAccounts,
      } as UserOAuthAccountService,
      {
        createSession: jest.fn().mockResolvedValue(tokenPair),
        rotateRefreshToken: jest.fn().mockResolvedValue(tokenPair),
        revokeSession: jest.fn().mockResolvedValue(true),
        revokeAllSessions: jest.fn().mockResolvedValue(2),
        ...overrides.sessions,
      } as UserSessionService,
      {
        getMe: jest.fn().mockResolvedValue({ id: '41', name: '홍' }),
        ...overrides.me,
      } as AuthMeService,
      {
        get: jest.fn().mockReturnValue(overrides.redirect),
      } as unknown as ConfigService<AppEnvironment, true>,
    );
  }

  it('start는 state 쿠키를 심고 provider로 302한다', () => {
    const response = {
      cookie: jest.fn(),
      redirect: jest.fn(),
    } as unknown as Response;
    const oauth = { buildAuthorizationUrl: jest.fn().mockReturnValue('https://p.example') };
    controller({ oauth }).start('kakao', response);

    expect(response.cookie).toHaveBeenCalledWith(
      OAUTH_STATE_COOKIE,
      expect.any(String),
      expect.objectContaining({ httpOnly: true }),
    );
    expect(oauth.buildAuthorizationUrl).toHaveBeenCalled();
    expect(response.redirect).toHaveBeenCalledWith(302, 'https://p.example');
  });

  it('지원하지 않는 provider는 400이다', () => {
    expect(() =>
      controller().start('facebook', { cookie: jest.fn(), redirect: jest.fn() } as unknown as Response),
    ).toThrow(BadRequestException);
  });

  it('callback은 state 쿠키를 검증하고 JSON 토큰을 낸다', async () => {
    const state = createOAuthState();
    const request = {
      headers: { cookie: `${OAUTH_STATE_COOKIE}=${state}`, 'user-agent': 'test' },
      ip: '127.0.0.1',
      requestId: 'req_1',
    } as unknown as Request;
    const response = {
      clearCookie: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      redirect: jest.fn(),
    } as unknown as Response;

    await controller().callback('kakao', 'code-1', state, request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      data: {
        access_token: 'access',
        refresh_token: 'refresh',
        token_type: 'Bearer',
        expires_in: expect.any(Number),
      },
      meta: { request_id: 'req_1' },
    });
  });

  it('callback에 OAUTH_SUCCESS_REDIRECT가 있으면 302한다', async () => {
    const state = createOAuthState();
    const request = {
      headers: { cookie: `${OAUTH_STATE_COOKIE}=${state}` },
      ip: '127.0.0.1',
      requestId: 'req_1',
    } as unknown as Request;
    const response = {
      clearCookie: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      redirect: jest.fn(),
    } as unknown as Response;

    await controller({ redirect: 'http://localhost:5173/oauth/done' }).callback(
      'kakao',
      'code-1',
      state,
      request,
      response,
    );

    expect(response.redirect).toHaveBeenCalledWith(
      302,
      expect.stringContaining('http://localhost:5173/oauth/done?'),
    );
  });

  it('refresh·logout·me 응답 모양을 유지한다', async () => {
    const ctl = controller();
    await expect(ctl.refresh({ refresh_token: 'r' })).resolves.toMatchObject({
      access_token: 'access',
      token_type: 'Bearer',
    });

    const request = { headers: {} } as unknown as Request;
    attachAuthPrincipal(request, { userId: 41n, sessionId: 7n });
    const principal = { userId: 41n, sessionId: 7n };

    await expect(ctl.logout(principal)).resolves.toEqual({ revoked: true });
    await expect(ctl.logoutAll(principal)).resolves.toEqual({ revoked_count: 2 });
    await expect(ctl.me(principal)).resolves.toEqual({ id: '41', name: '홍' });
  });
});
