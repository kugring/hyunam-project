import { BadRequestException, type ArgumentsHost } from '@nestjs/common';

import { ApiExceptionFilter } from './api-exception.filter';

function host(response: { status: jest.Mock; json: jest.Mock }): ArgumentsHost {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ requestId: 'req_error' }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
}

describe('ApiExceptionFilter', () => {
  it('명시적 domain 오류 계약을 보존한다', () => {
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const exception = new BadRequestException({
      code: 'DOMAIN_ERROR',
      message: '잘못된 요청입니다.',
      details: { id: 10n },
    });

    new ApiExceptionFilter().catch(exception, host(response));

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'DOMAIN_ERROR',
        message: '잘못된 요청입니다.',
        details: { id: '10' },
      },
      meta: { request_id: 'req_error' },
    });
  });

  it('예상하지 못한 오류의 내부 message를 숨긴다', () => {
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    new ApiExceptionFilter().catch(new Error('database credential'), host(response));

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json.mock.calls[0][0]).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: '서버에서 요청을 처리하지 못했습니다.',
        details: {},
      },
      meta: { request_id: 'req_error' },
    });
  });
});
