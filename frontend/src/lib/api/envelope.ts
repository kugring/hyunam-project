/**
 * 기술스펙 §2 공통 envelope.
 * BIGINT id·금액은 string.
 */

export type ApiMeta = {
  request_id: string;
};

export type ApiSuccess<T> = {
  data: T;
  meta: ApiMeta;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta: ApiMeta;
};

export type PageInfo = {
  has_next: boolean;
  next_cursor: string | null;
  limit: number;
};

export type ListData<T> = {
  items: T[];
  page_info: PageInfo;
};

export class ApiClientError extends Error {
  readonly code: string;
  readonly details: unknown;
  readonly requestId: string;
  readonly status: number;

  constructor(status: number, body: ApiErrorBody) {
    super(body.error.message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = body.error.code;
    this.details = body.error.details;
    this.requestId = body.meta.request_id;
  }
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== 'object') return false;
  const err = (value as ApiErrorBody).error;
  const meta = (value as ApiErrorBody).meta;
  return (
    !!err &&
    typeof err.code === 'string' &&
    typeof err.message === 'string' &&
    !!meta &&
    typeof meta.request_id === 'string'
  );
}
