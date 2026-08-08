import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/config', () => ({
  getApiConfig: () => ({ live: true, baseUrl: 'http://api.test' }),
}));

import { refreshAccessToken } from '@/lib/auth/refresh';
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '@/lib/auth/token-store';

function tokenResponse(access: string, refresh: string) {
  return new Response(
    JSON.stringify({
      data: { access_token: access, refresh_token: refresh, expires_in: 600 },
      meta: { request_id: 'x' },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

describe('refreshAccessToken', () => {
  beforeEach(() => {
    clearTokens();
    vi.restoreAllMocks();
  });
  afterEach(() => clearTokens());

  it('동시에 여러 번 불러도 서버에는 한 번만 간다', async () => {
    // 서버가 refresh를 회전시키므로 두 번째 요청은 이미 폐기된 토큰을 쓴다.
    // 화면 하나가 API를 병렬로 부르다 만료되면 그 전부가 동시에 갱신을 시도한다.
    setTokens({ access_token: 'a1', refresh_token: 'r1', expires_in: 600 });
    const fetchMock = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return tokenResponse('a2', 'r2');
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await Promise.all([
      refreshAccessToken(),
      refreshAccessToken(),
      refreshAccessToken(),
      refreshAccessToken(),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(results).toEqual([true, true, true, true]);
    expect(getAccessToken()).toBe('a2');
    expect(getRefreshToken()).toBe('r2');
  });

  it('끝난 뒤 다시 부르면 새로 요청한다', async () => {
    setTokens({ access_token: 'a1', refresh_token: 'r1', expires_in: 600 });
    const fetchMock = vi.fn(async () => tokenResponse('a2', 'r2'));
    vi.stubGlobal('fetch', fetchMock);

    await refreshAccessToken();
    await refreshAccessToken();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('서버가 거절하면 토큰을 지운다 — 붙잡고 있어도 계속 401이다', async () => {
    setTokens({ access_token: 'a1', refresh_token: 'dead', expires_in: 600 });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 401 })),
    );

    const ok = await refreshAccessToken();

    expect(ok).toBe(false);
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  it('네트워크 오류로는 토큰을 지우지 않는다 — 잠깐 끊긴 것뿐이다', async () => {
    setTokens({ access_token: 'a1', refresh_token: 'r1', expires_in: 600 });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    const ok = await refreshAccessToken();

    expect(ok).toBe(false);
    expect(getRefreshToken()).toBe('r1');
  });

  it('refresh 토큰이 없으면 요청하지 않는다', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await refreshAccessToken()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
