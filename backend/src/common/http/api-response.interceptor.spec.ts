import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';

import { ApiResponseInterceptor } from './api-response.interceptor';

describe('ApiResponseInterceptor', () => {
  it('성공 envelope와 BigInt 문자열 계약을 적용한다', async () => {
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ requestId: 'req_1' }) }),
    } as unknown as ExecutionContext;
    const next = { handle: () => of({ id: 7n }) } as CallHandler;

    await expect(
      lastValueFrom(new ApiResponseInterceptor().intercept(context, next)),
    ).resolves.toEqual({
      data: { id: '7' },
      meta: { request_id: 'req_1' },
    });
  });
});
