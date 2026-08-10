import { OAuthProvider } from '@prisma/client';

import {
  isOAuthProviderSlug,
  OAUTH_PROVIDER_SLUGS,
  parseOAuthProvider,
  toOAuthProviderSlug,
} from './oauth-provider';

describe('OAuth provider 계약', () => {
  it.each([
    ['kakao', OAuthProvider.KAKAO],
    ['naver', OAuthProvider.NAVER],
    ['google', OAuthProvider.GOOGLE],
  ] as const)('%s slug를 Prisma enum과 양방향 매핑한다', (slug, provider) => {
    expect(parseOAuthProvider(slug)).toBe(provider);
    expect(toOAuthProviderSlug(provider)).toBe(slug);
  });

  it('문서에 확정된 세 provider만 노출한다', () => {
    expect(OAUTH_PROVIDER_SLUGS).toEqual(['kakao', 'naver', 'google']);
  });

  it.each(['KAKAO', 'apple', '', ' kakao'])('허용하지 않은 slug %p를 거부한다', (value) => {
    expect(isOAuthProviderSlug(value)).toBe(false);
    expect(() => parseOAuthProvider(value)).toThrow('지원하지 않는 OAuth provider');
  });
});
