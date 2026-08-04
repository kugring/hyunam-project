import { BadGatewayException, BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';
import { z } from 'zod';

import { type AppEnvironment } from '@/common/config';

import {
  type OAuthAuthorizationCallback,
  type OAuthProviderProfile,
} from './oauth-adapter.types';
import { OAuthHttpClient, type OAuthHttpRequest } from './oauth-http-client';
import { isOAuthState } from './oauth-state';

const PROVIDER_ENDPOINTS = {
  [OAuthProvider.KAKAO]: {
    authorization: 'https://kauth.kakao.com/oauth/authorize',
    token: 'https://kauth.kakao.com/oauth/token',
    profile: 'https://kapi.kakao.com/v2/user/me',
  },
  [OAuthProvider.NAVER]: {
    authorization: 'https://nid.naver.com/oauth2.0/authorize',
    token: 'https://nid.naver.com/oauth2.0/token',
    profile: 'https://openapi.naver.com/v1/nid/me',
  },
  [OAuthProvider.GOOGLE]: {
    authorization: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    profile: 'https://openidconnect.googleapis.com/v1/userinfo',
  },
} as const;

const accessTokenSchema = z.object({ access_token: z.string().min(1) });

const kakaoProfileSchema = z.object({
  id: z.union([z.string().min(1).max(255), z.number().int().safe().nonnegative()]),
  kakao_account: z
    .object({
      email: z.string().optional(),
      is_email_valid: z.boolean().optional(),
      is_email_verified: z.boolean().optional(),
      name: z.string().optional(),
      profile: z.object({ nickname: z.string().optional() }).optional(),
    })
    .optional(),
});

const naverProfileSchema = z.object({
  resultcode: z.literal('00'),
  response: z.object({
    id: z.string().min(1).max(255),
    email: z.string().optional(),
    name: z.string().optional(),
    nickname: z.string().optional(),
  }),
});

const googleProfileSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
});

interface ProviderCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

@Injectable()
export class OAuthProviderAdapterService {
  constructor(
    private readonly configService: ConfigService<AppEnvironment, true>,
    private readonly httpClient: OAuthHttpClient,
  ) {}

  buildAuthorizationUrl(provider: OAuthProvider, state: string): string {
    if (!isOAuthState(state)) {
      throw new BadRequestException('유효하지 않은 OAuth state입니다.');
    }

    const credentials = this.credentials(provider);
    const url = new URL(PROVIDER_ENDPOINTS[provider].authorization);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', credentials.clientId);
    url.searchParams.set('redirect_uri', credentials.redirectUri);
    url.searchParams.set('state', state);

    if (provider === OAuthProvider.GOOGLE) {
      url.searchParams.set('scope', 'openid profile email');
    }

    return url.toString();
  }

  async completeAuthorization(callback: OAuthAuthorizationCallback): Promise<OAuthProviderProfile> {
    if (callback.code.trim().length === 0 || callback.code.length > 4_096) {
      throw new BadRequestException('유효하지 않은 OAuth authorization code입니다.');
    }
    if (!isOAuthState(callback.state)) {
      throw new BadRequestException('유효하지 않은 OAuth state입니다.');
    }

    const accessToken = await this.exchangeCode(callback);
    const profileBody = await this.requestJson({
      url: PROVIDER_ENDPOINTS[callback.provider].profile,
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    try {
      return this.normalizeProfile(callback.provider, profileBody);
    } catch {
      throw this.providerFailure();
    }
  }

  private async exchangeCode(callback: OAuthAuthorizationCallback): Promise<string> {
    const credentials = this.credentials(callback.provider);
    const form = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      redirect_uri: credentials.redirectUri,
      code: callback.code,
    });

    if (callback.provider === OAuthProvider.NAVER) {
      form.set('state', callback.state);
    }

    const body = await this.requestJson({
      url: PROVIDER_ENDPOINTS[callback.provider].token,
      method: 'POST',
      form,
    });

    try {
      return accessTokenSchema.parse(body).access_token;
    } catch {
      throw this.providerFailure();
    }
  }

  private async requestJson(request: OAuthHttpRequest): Promise<unknown> {
    try {
      const response = await this.httpClient.request(request);

      if (response.status < 200 || response.status >= 300) {
        throw this.providerFailure();
      }

      return response.body;
    } catch {
      throw this.providerFailure();
    }
  }

  private normalizeProfile(provider: OAuthProvider, body: unknown): OAuthProviderProfile {
    switch (provider) {
      case OAuthProvider.KAKAO: {
        const profile = kakaoProfileSchema.parse(body);
        const account = profile.kakao_account;
        const nickname = this.text(account?.profile?.nickname, 100);
        const email =
          account?.is_email_valid === true && account.is_email_verified === true
            ? this.email(account.email)
            : null;

        return {
          provider,
          providerAccountId: String(profile.id),
          name: this.text(account?.name, 100) ?? nickname,
          nickname,
          email,
        };
      }
      case OAuthProvider.NAVER: {
        const profile = naverProfileSchema.parse(body).response;
        const nickname = this.text(profile.nickname, 100);

        return {
          provider,
          providerAccountId: profile.id,
          name: this.text(profile.name, 100) ?? nickname,
          nickname,
          email: this.email(profile.email),
        };
      }
      case OAuthProvider.GOOGLE: {
        const profile = googleProfileSchema.parse(body);

        return {
          provider,
          providerAccountId: profile.sub,
          name: this.text(profile.name, 100),
          nickname: null,
          email: profile.email_verified === true ? this.email(profile.email) : null,
        };
      }
    }
  }

  private credentials(provider: OAuthProvider): ProviderCredentials {
    switch (provider) {
      case OAuthProvider.KAKAO:
        return this.readCredentials('KAKAO');
      case OAuthProvider.NAVER:
        return this.readCredentials('NAVER');
      case OAuthProvider.GOOGLE:
        return this.readCredentials('GOOGLE');
    }
  }

  private readCredentials(prefix: 'KAKAO' | 'NAVER' | 'GOOGLE'): ProviderCredentials {
    return {
      clientId: this.requiredConfig(`OAUTH_${prefix}_CLIENT_ID`),
      clientSecret: this.requiredConfig(`OAUTH_${prefix}_CLIENT_SECRET`),
      redirectUri: this.requiredConfig(`OAUTH_${prefix}_REDIRECT_URI`),
    };
  }

  private requiredConfig(
    key:
      | 'OAUTH_KAKAO_CLIENT_ID'
      | 'OAUTH_KAKAO_CLIENT_SECRET'
      | 'OAUTH_KAKAO_REDIRECT_URI'
      | 'OAUTH_NAVER_CLIENT_ID'
      | 'OAUTH_NAVER_CLIENT_SECRET'
      | 'OAUTH_NAVER_REDIRECT_URI'
      | 'OAUTH_GOOGLE_CLIENT_ID'
      | 'OAUTH_GOOGLE_CLIENT_SECRET'
      | 'OAUTH_GOOGLE_REDIRECT_URI',
  ): string {
    const value = this.configService.get(key, { infer: true });

    if (value === undefined) {
      throw new Error(`${key}가 설정되지 않았습니다.`);
    }

    return value;
  }

  private text(value: string | undefined, maxCharacters: number): string | null {
    const normalized = value?.trim();
    if (normalized === undefined || normalized.length === 0) return null;
    return Array.from(normalized).slice(0, maxCharacters).join('');
  }

  private email(value: string | undefined): string | null {
    const normalized = this.text(value, 320);
    return normalized !== null && z.string().email().safeParse(normalized).success ? normalized : null;
  }

  private providerFailure(): BadGatewayException {
    return new BadGatewayException('OAuth 공급자 응답을 처리할 수 없습니다.');
  }
}
