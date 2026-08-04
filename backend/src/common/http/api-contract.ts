import type { Request } from 'express';

export interface RequestWithId extends Request {
  requestId: string;
}

export interface ApiMeta {
  request_id: string;
}

export interface ApiSuccess<T> {
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details: unknown;
  };
  meta: ApiMeta;
}
