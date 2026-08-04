import { OAuthProvider } from '@prisma/client';

export const OAUTH_PROVIDER_SLUGS = ['kakao', 'naver', 'google'] as const;

export type OAuthProviderSlug = (typeof OAUTH_PROVIDER_SLUGS)[number];

const PROVIDER_BY_SLUG: Record<OAuthProviderSlug, OAuthProvider> = {
  kakao: OAuthProvider.KAKAO,
  naver: OAuthProvider.NAVER,
  google: OAuthProvider.GOOGLE,
};

export function isOAuthProviderSlug(value: string): value is OAuthProviderSlug {
  return OAUTH_PROVIDER_SLUGS.some((provider) => provider === value);
}

export function parseOAuthProvider(value: string): OAuthProvider {
  if (!isOAuthProviderSlug(value)) {
    throw new Error(`지원하지 않는 OAuth provider입니다: ${value}`);
  }

  return PROVIDER_BY_SLUG[value];
}

export function toOAuthProviderSlug(provider: OAuthProvider): OAuthProviderSlug {
  switch (provider) {
    case OAuthProvider.KAKAO:
      return 'kakao';
    case OAuthProvider.NAVER:
      return 'naver';
    case OAuthProvider.GOOGLE:
      return 'google';
  }
}
