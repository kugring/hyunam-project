import { BadRequestException, HttpStatus, type ArgumentsHost } from '@nestjs/common';

import { ApiExceptionFilter } from './api-exception.filter';
import { DomainErrorRegistry } from './domain-error.registry';

class SampleDomainError extends Error {}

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

  it('등록된 도메인 오류를 registry 상태·코드로 내보낸다', () => {
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const registry = new DomainErrorRegistry();
    registry.register([
      { error: SampleDomainError, status: HttpStatus.CONFLICT, code: 'SAMPLE_CONFLICT' },
    ]);

    new ApiExceptionFilter(registry).catch(new SampleDomainError('이미 처리된 주문입니다.'), host(response));

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'SAMPLE_CONFLICT',
        message: '이미 처리된 주문입니다.',
        details: {},
      },
      meta: { request_id: 'req_error' },
    });
  });

  it('등록되지 않은 도메인 오류는 500으로 덮는다', () => {
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    new ApiExceptionFilter(new DomainErrorRegistry()).catch(
      new SampleDomainError('user 41 lacks ORG_MANAGE'),
      host(response),
    );

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json.mock.calls[0][0].error).toEqual({
      code: 'INTERNAL_SERVER_ERROR',
      message: '서버에서 요청을 처리하지 못했습니다.',
      details: {},
    });
  });
});
