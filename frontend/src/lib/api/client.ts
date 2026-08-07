import { assertLiveAllowed, getApiConfig, type ApiConfig } from '@/lib/api/config';
import {
  ApiClientError,
  isApiErrorBody,
  type ApiSuccess,
} from '@/lib/api/envelope';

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

/**
 * 실 HTTP 호출. `VITE_API_LIVE=true`일 때만 사용한다.
 * JWT·PIN 헤더는 P7에서 붙인다.
 */
export async function apiRequest<T>(options: RequestOptions): Promise<ApiSuccess<T>> {
  const config = options.config ?? getApiConfig();
  assertLiveAllowed(config);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  const response = await fetch(buildUrl(config.baseUrl, options.path, options.query), {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
    credentials: 'include',
  });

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
