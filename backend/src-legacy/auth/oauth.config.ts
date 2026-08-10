import { ConfigService } from '@nestjs/config';

export interface OAuthProfile {
  provider_account_id: string;
  name?: string;
  email?: string;
}

export interface OAuthProviderConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  scope: string;
  parseProfile: (json: any) => OAuthProfile;
}

/** provider별 엔드포인트·프로필 파서 (레거시 카카오/네이버 설정 + 구글 추가). */
export function getProviderConfig(
  provider: string,
  config: ConfigService,
): OAuthProviderConfig | null {
  const P = provider.toUpperCase();
  const clientId = config.get<string>(`${P}_CLIENT_ID`, '');
  const clientSecret = config.get<string>(`${P}_CLIENT_SECRET`, '');
  const callbackUrl = config.get<string>(`${P}_CALLBACK_URL`, '');
  if (!clientId || !clientSecret || !callbackUrl) return null; // 크레덴셜 없으면 비활성

  const common = { clientId, clientSecret, callbackUrl };
  switch (provider) {
    case 'kakao':
      return {
        ...common,
        authorizeUrl: 'https://kauth.kakao.com/oauth/authorize',
        tokenUrl: 'https://kauth.kakao.com/oauth/token',
        userInfoUrl: 'https://kapi.kakao.com/v2/user/me',
        scope: 'profile_nickname',
        parseProfile: (j) => ({
          provider_account_id: String(j.id),
          name: j.kakao_account?.profile?.nickname ?? j.properties?.nickname,
        }),
      };
    case 'naver':
      return {
        ...common,
        authorizeUrl: 'https://nid.naver.com/oauth2.0/authorize',
        tokenUrl: 'https://nid.naver.com/oauth2.0/token',
        userInfoUrl: 'https://openapi.naver.com/v1/nid/me',
        scope: 'email',
        parseProfile: (j) => ({
          provider_account_id: String(j.response?.id),
          name: j.response?.name ?? j.response?.nickname,
          email: j.response?.email,
        }),
      };
    case 'google':
      return {
        ...common,
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        userInfoUrl: 'https://www.googleapis.com/oauth2/v3/userinfo',
        scope: 'openid profile email',
        parseProfile: (j) => ({
          provider_account_id: String(j.sub),
          name: j.name,
          email: j.email,
        }),
      };
    default:
      return null;
  }
}
