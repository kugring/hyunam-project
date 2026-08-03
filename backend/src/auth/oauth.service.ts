import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthProvider } from '@prisma/client';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from './auth.types';
import { getProviderConfig, OAuthProviderConfig } from './oauth.config';

/**
 * 표준 OAuth2 Authorization Code 흐름 (카카오/네이버/구글).
 * 별도 passport 전략 없이 provider 엔드포인트에 직접 요청 → provider-agnostic.
 * 크레덴셜(.env)이 없으면 provider가 비활성이라 부팅엔 영향 없음.
 */
@Injectable()
export class OAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private cfg(provider: string): OAuthProviderConfig {
    const c = getProviderConfig(provider, this.config);
    if (!c) {
      throw new AppException(
        ResponseCode.INTERNAL,
        HttpStatus.NOT_IMPLEMENTED,
        `${provider} OAuth 미설정 — 크레덴셜(.env) 필요`,
      );
    }
    return c;
  }

  /** provider authorize URL 생성(리다이렉트 대상). */
  buildAuthorizeUrl(provider: string, state: string): string {
    const c = this.cfg(provider);
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: c.clientId,
      redirect_uri: c.callbackUrl,
      scope: c.scope,
      state,
    });
    return `${c.authorizeUrl}?${params.toString()}`;
  }

  /** 콜백: code → 토큰 → 프로필 → Account/User upsert → JWT. */
  async handleCallback(provider: string, code: string): Promise<{ token: string; onboarding_required: boolean }> {
    const c = this.cfg(provider);
    const accessToken = await this.exchangeCode(c, code);
    const profile = c.parseProfile(await this.fetchProfile(c, accessToken));
    if (!profile.provider_account_id) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '프로필 조회 실패');
    }

    const providerEnum = provider.toUpperCase() as AuthProvider;
    const account = await this.prisma.account.findUnique({
      where: {
        provider_provider_account_id: {
          provider: providerEnum,
          provider_account_id: profile.provider_account_id,
        },
      },
      include: { user: true },
    });

    let user = account?.user;
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          name: profile.name ?? '',
          email: profile.email ?? null,
          accounts: {
            create: { provider: providerEnum, provider_account_id: profile.provider_account_id },
          },
        },
      });
    }

    // 온보딩: name + PIN 완료 전에는 제한(정책 §흐름 2.3)
    const onboardingRequired = !user.name || !user.pin_hash;
    const payload: JwtPayload = { sub: user.id, role: user.role, am: 'oauth' };
    const token = this.jwt.sign(payload, {
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '10y'),
    });
    return { token, onboarding_required: onboardingRequired };
  }

  private async exchangeCode(c: OAuthProviderConfig, code: string): Promise<string> {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: c.clientId,
      client_secret: c.clientSecret,
      redirect_uri: c.callbackUrl,
      code,
    });
    const res = await fetch(c.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '토큰 교환 실패');
    }
    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, 'access_token 없음');
    }
    return json.access_token;
  }

  private async fetchProfile(c: OAuthProviderConfig, accessToken: string): Promise<any> {
    const res = await fetch(c.userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new AppException(ResponseCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED, '프로필 조회 실패');
    }
    return res.json();
  }
}
