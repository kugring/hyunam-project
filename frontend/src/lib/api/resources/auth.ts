import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';
import { AUTH_ME_FIXTURE, fixtureOk, type AuthMeFixture } from '@/lib/api/fixtures';

/**
 * 현재 사용자. live off면 fixture.
 * OpenAPI `GET /auth/me`
 */
export async function getAuthMe(options?: {
  signal?: AbortSignal;
}): Promise<ApiSuccess<AuthMeFixture>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(AUTH_ME_FIXTURE, 'fixture-auth-me');
  }

  return apiRequest<AuthMeFixture>({
    path: '/auth/me',
    signal: options?.signal,
    config,
  });
}
