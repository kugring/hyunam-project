import { randomUUID } from 'node:crypto';

import type { NextFunction, Request, RequestHandler, Response } from 'express';

import type { RequestWithId } from './api-contract';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{1,100}$/;

export function resolveRequestId(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate !== undefined && SAFE_REQUEST_ID.test(candidate)
    ? candidate
    : `req_${randomUUID()}`;
}

export const requestIdMiddleware: RequestHandler = (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  const requestId = resolveRequestId(request.headers['x-request-id']);
  (request as RequestWithId).requestId = requestId;
  response.setHeader('X-Request-Id', requestId);
  next();
};
