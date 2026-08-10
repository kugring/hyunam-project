import type { NextFunction, Request, Response } from 'express';

import type { RequestWithId } from './api-contract';
import { requestIdMiddleware, resolveRequestId } from './request-id.middleware';

describe('requestIdMiddleware', () => {
  it('안전한 client request id를 보존한다', () => {
    expect(resolveRequestId('gateway:abc-123')).toBe('gateway:abc-123');
  });

  it('없거나 안전하지 않은 값은 서버 ID로 교체한다', () => {
    expect(resolveRequestId(undefined)).toMatch(/^req_[0-9a-f-]{36}$/);
    expect(resolveRequestId('bad id\n')).toMatch(/^req_[0-9a-f-]{36}$/);
  });

  it('request context와 response header에 같은 ID를 둔다', () => {
    const request = { headers: { 'x-request-id': 'req_test' } } as unknown as Request;
    const response = { setHeader: jest.fn() } as unknown as Response;
    const next = jest.fn() as NextFunction;

    requestIdMiddleware(request, response, next);

    expect((request as RequestWithId).requestId).toBe('req_test');
    expect(response.setHeader).toHaveBeenCalledWith('X-Request-Id', 'req_test');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
