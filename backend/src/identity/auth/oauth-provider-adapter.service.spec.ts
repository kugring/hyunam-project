import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';

import { type AppEnvironment, validateEnvironment } from '@/common/config';

import { OAuthHttpClient } from './oauth-http-client';
import { OAuthProviderAdapterService } from './oauth-provider-adapter.service';
import { createOAuthState } from './oauth-state';

const SECRET = 'oauth-client-secret-that-is-at-least-32-characters';

function createHarness() {
  const config = new ConfigService<AppEnvironment, true>(
    validateEnvironment({
      NODE_ENV: 'test',
      OAUTH_KAKAO_CLIENT_ID: 'kakao-id',
      OAUTH_KAKAO_CLIENT_SECRET: `${SECRET}-kakao`,
      OAUTH_KAKAO_REDIRECT_URI: 'https://service.example/api/auth/kakao/callback',
      OAUTH_NAVER_CLIENT_ID: 'naver-id',
      OAUTH_NAVER_CLIENT_SECRET: `${SECRET}-naver`,
      OAUTH_NAVER_REDIRECT_URI: 'https://service.example/api/auth/naver/callback',
      OAUTH_GOOGLE_CLIENT_ID: 'google-id',
      OAUTH_GOOGLE_CLIENT_SECRET: `${SECRET}-google`,
      OAUTH_GOOGLE_REDIRECT_URI: 'https://service.example/api/auth/google/callback',
    }),
  );
  const request = jest.fn();
  const httpClient = { request } as unknown as OAuthHttpClient;
  const service = new OAuthProviderAdapterService(config, httpClient);

  return { service, request };
}

describe('OAuthProviderAdapterService', () => {
  it.each([
    [OAuthProvider.KAKAO, 'https://kauth.kakao.com/oauth/authorize', 'kakao-id'],
    [OAuthProvider.NAVER, 'https://nid.naver.com/oauth2.0/authorize', 'naver-id'],
    [OAuthProvider.GOOGLE, 'https://accounts.google.com/o/oauth2/v2/auth', 'google-id'],
  ] as const)('%s authorization URL을 state와 함께 생성한다', (provider, endpoint, clientId) => {
    const { service } = createHarness();
    const state = createOAuthState();
    const url = new URL(service.buildAuthorizationUrl(provider, state));

    expect(url.origin + url.pathname).toBe(endpoint);
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe(clientId);
    expect(url.searchParams.get('state')).toBe(state);
    expect(url.searchParams.get('redirect_uri')).toContain(`/auth/${provider.toLowerCase()}/callback`);
    expect(url.searchParams.get('scope')).toBe(
      provider === OAuthProvider.GOOGLE ? 'openid profile email' : null,
    );
  });

  it('카카오 code를 form으로 교환하고 검증된 email의 profile을 정규화한다', async () => {
    const { service, request } = createHarness();
    const state = createOAuthState();
    request
      .mockResolvedValueOnce({ status: 200, body: { access_token: 'kakao-access' } })
      .mockResolvedValueOnce({
        status: 200,
        body: {
          id: 123456789,
          kakao_account: {
            email: 'member@example.com',
            is_email_valid: true,
            is_email_verified: true,
            profile: { nickname: '현암이' },
          },
        },
      });

    await expect(
      service.completeAuthorization({ provider: OAuthProvider.KAKAO, code: 'code', state }),
    ).resolves.toEqual({
      provider: OAuthProvider.KAKAO,
      providerAccountId: '123456789',
      name: '현암이',
      nickname: '현암이',
      email: 'member@example.com',
    });
    const tokenRequest = request.mock.calls[0][0];
    expect(tokenRequest.url).toBe('https://kauth.kakao.com/oauth/token');
    expect(tokenRequest.url).not.toContain('code');
    expect(tokenRequest.form.get('code')).toBe('code');
    expect(tokenRequest.form.get('client_secret')).toBe(`${SECRET}-kakao`);
    expect(request.mock.calls[1][0]).toEqual({
      url: 'https://kapi.kakao.com/v2/user/me',
      method: 'GET',
      headers: { Authorization: 'Bearer kakao-access' },
    });
  });

  it('네이버 token 요청에 state를 포함하고 profile을 정규화한다', async () => {
    const { service, request } = createHarness();
    const state = createOAuthState();
    request
      .mockResolvedValueOnce({ status: 200, body: { access_token: 'naver-access' } })
      .mockResolvedValueOnce({
        status: 200,
        body: {
          resultcode: '00',
          response: {
            id: 'naver-user-id',
            email: 'naver@example.com',
            name: '홍길동',
            nickname: '길동',
          },
        },
      });

    await expect(
      service.completeAuthorization({ provider: OAuthProvider.NAVER, code: 'code', state }),
    ).resolves.toEqual({
      provider: OAuthProvider.NAVER,
      providerAccountId: 'naver-user-id',
      name: '홍길동',
      nickname: '길동',
      email: 'naver@example.com',
    });
    expect(request.mock.calls[0][0].form.get('state')).toBe(state);
    expect(request.mock.calls[1][0].url).toBe('https://openapi.naver.com/v1/nid/me');
  });

  it('Google code를 교환하고 verified email만 정규화한다', async () => {
    const { service, request } = createHarness();
    const state = createOAuthState();
    request
      .mockResolvedValueOnce({ status: 200, body: { access_token: 'google-access' } })
      .mockResolvedValueOnce({
        status: 200,
        body: {
          sub: 'google-user-id',
          email: 'unverified@example.com',
          email_verified: false,
          name: 'Google User',
        },
      });

    await expect(
      service.completeAuthorization({ provider: OAuthProvider.GOOGLE, code: 'code', state }),
    ).resolves.toEqual({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: 'google-user-id',
      name: 'Google User',
      nickname: null,
      email: null,
    });
    expect(request.mock.calls[0][0].url).toBe('https://oauth2.googleapis.com/token');
    expect(request.mock.calls[1][0].url).toBe(
      'https://openidconnect.googleapis.com/v1/userinfo',
    );
  });

  it.each([
    { status: 401, body: { error: 'secret-provider-error' } },
    { status: 200, body: { refresh_token: 'no-access-token' } },
  ])('token 응답 실패를 credential 없는 공통 오류로 바꾼다: %p', async (tokenResponse) => {
    const { service, request } = createHarness();
    request.mockResolvedValueOnce(tokenResponse);

    const operation = service.completeAuthorization({
      provider: OAuthProvider.KAKAO,
      code: 'code',
      state: createOAuthState(),
    });
    await expect(operation).rejects.toThrow(BadGatewayException);
    await expect(operation).rejects.not.toThrow('secret-provider-error');
  });

  it('필수 provider account ID가 없는 profile을 거부한다', async () => {
    const { service, request } = createHarness();
    request
      .mockResolvedValueOnce({ status: 200, body: { access_token: 'access' } })
      .mockResolvedValueOnce({ status: 200, body: { email: 'member@example.com' } });

    await expect(
      service.completeAuthorization({
        provider: OAuthProvider.GOOGLE,
        code: 'code',
        state: createOAuthState(),
      }),
    ).rejects.toThrow(BadGatewayException);
  });

  it.each([
    { code: '', state: createOAuthState() },
    { code: 'code', state: 'invalid-state' },
  ])('잘못된 callback 입력은 외부 호출 전에 거부한다: %p', async ({ code, state }) => {
    const { service, request } = createHarness();

    await expect(
      service.completeAuthorization({ provider: OAuthProvider.KAKAO, code, state }),
    ).rejects.toThrow(BadRequestException);
    expect(request).not.toHaveBeenCalled();
  });
});
