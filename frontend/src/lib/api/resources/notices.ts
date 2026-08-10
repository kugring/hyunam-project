import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess, ListData } from '@/lib/api/envelope';
import { fixtureList, NOTICE_FIXTURES, type NoticeFixture } from '@/lib/api/fixtures';

/**
 * 공지 목록. live off면 fixture.
 * OpenAPI `GET /church/notices` — 응답 필드 정밀 매핑은 P7.
 */
export async function listNotices(options?: {
  limit?: number;
  signal?: AbortSignal;
}): Promise<ApiSuccess<ListData<NoticeFixture>>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureList(NOTICE_FIXTURES, options?.limit ?? 20, 'fixture-notices');
  }

  return apiRequest<ListData<NoticeFixture>>({
    path: '/church/notices',
    query: { limit: options?.limit },
    signal: options?.signal,
    config,
  });
}
