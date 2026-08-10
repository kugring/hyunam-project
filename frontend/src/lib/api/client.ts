import { assertLiveAllowed, getApiConfig, type ApiConfig } from '@/lib/api/config';
import {
  ApiClientError,
  isApiErrorBody,
  type ApiSuccess,
} from '@/lib/api/envelope';
import { refreshAccessToken } from '@/lib/auth/refresh';
import { getAccessToken, isAccessExpiring, getRefreshToken } from '@/lib/auth/token-store';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export type RequestOptions = {
  method?: HttpMethod;
  path: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  /** Idempotency-Key 등 */
  idempotencyKey?: string;
  signal?: AbortSignal;
  config?: ApiConfig;
};

function buildUrl(baseUrl: string, path: string, query?: RequestOptions['query']): string {
  const url = new URL(path.startsWith('http') ? path : `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function buildHeaders(options: RequestOptions): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };
  // FormData면 Content-Type을 건드리지 않는다. 브라우저가 multipart boundary를
  // 직접 붙여야 하는데, 여기서 지정하면 boundary가 빠져 서버가 파싱하지 못한다.
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  const token = getAccessToken();
  // 호출부가 Authorization을 직접 넣었으면 존중한다(PIN 세션 등 다른 인증 축).
  if (token !== null && headers.Authorization === undefined) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function send(options: RequestOptions, config: ApiConfig): Promise<Response> {
  return fetch(buildUrl(config.baseUrl, options.path, options.query), {
    method: options.method ?? 'GET',
    headers: buildHeaders(options),
    body: toRequestBody(options.body),
    signal: options.signal,
    credentials: 'include',
  });
}

function toRequestBody(body: unknown): BodyInit | undefined {
  if (body === undefined) return undefined;
  return body instanceof FormData ? body : JSON.stringify(body);
}

/**
 * 실 HTTP 호출. `VITE_API_LIVE=true`일 때만 사용한다.
 *
 * access가 만료됐으면 **보내기 전에** 먼저 갱신한다. 그래도 401이 오면 한 번 더
 * 갱신하고 딱 한 번 재시도한다 — 두 번째 401은 토큰 문제가 아니라 권한 문제라
 * 계속 돌면 무한 루프다.
 *
 * 갱신은 `refreshAccessToken`이 single-flight로 묶는다. 서버가 refresh를 회전시켜
 * 동시에 두 번 부르면 두 번째가 죽은 토큰을 쓰기 때문이다.
 */
export async function apiRequest<T>(options: RequestOptions): Promise<ApiSuccess<T>> {
  const config = options.config ?? getApiConfig();
  assertLiveAllowed(config);

  if (isAccessExpiring() && getRefreshToken() !== null) {
    await refreshAccessToken();
  }

  let response = await send(options, config);
  if (response.status === 401 && getRefreshToken() !== null) {
    const renewed = await refreshAccessToken();
    if (renewed) response = await send(options, config);
  }

  const json: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (isApiErrorBody(json)) {
      throw new ApiClientError(response.status, json);
    }
    throw new ApiClientError(response.status, {
      error: {
        code: 'HTTP_ERROR',
        message: `HTTP ${response.status}`,
      },
      meta: { request_id: 'unknown' },
    });
  }

  if (!json || typeof json !== 'object' || !('data' in json) || !('meta' in json)) {
    throw new ApiClientError(500, {
      error: { code: 'INVALID_ENVELOPE', message: '응답 envelope가 올바르지 않습니다.' },
      meta: { request_id: 'unknown' },
    });
  }

  return json as ApiSuccess<T>;
}
