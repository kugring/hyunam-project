import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';

import type { ApiErrorBody, RequestWithId } from './api-contract';
import { serializeBigInt } from './bigint.serializer';
import type { DomainErrorRegistry } from './domain-error.registry';

const STATUS_CODES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'INVALID_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
};

const INTERNAL_MESSAGE = '서버에서 요청을 처리하지 못했습니다.';

type ExplicitError = { code?: unknown; message?: unknown; details?: unknown };

interface ResolvedError {
  status: number;
  code: string;
  message: string;
  details: unknown;
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  /** 도메인 규칙은 각 모듈이 등록한다. registry가 없으면 도메인 오류도 500이다. */
  constructor(private readonly domainErrors?: DomainErrorRegistry) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();
    const resolved = this.resolve(exception);

    if (resolved.status >= HttpStatus.INTERNAL_SERVER_ERROR) this.logger.error(exception);

    const body: ApiErrorBody = {
      error: { code: resolved.code, message: resolved.message, details: resolved.details },
      meta: { request_id: request.requestId },
    };

    response.status(resolved.status).json(serializeBigInt(body));
  }

  private resolve(exception: unknown): ResolvedError {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const source = exception.getResponse();
      const explicit =
        typeof source === 'object' && source !== null ? (source as ExplicitError) : {};
      const internal = status >= HttpStatus.INTERNAL_SERVER_ERROR;

      return {
        status,
        code:
          typeof explicit.code === 'string'
            ? explicit.code
            : (STATUS_CODES[status] ?? 'INTERNAL_SERVER_ERROR'),
        message: internal
          ? INTERNAL_MESSAGE
          : this.resolveMessage(explicit.message, source, exception),
        details: internal ? {} : (explicit.details ?? {}),
      };
    }

    const domain = this.domainErrors?.resolve(exception);
    if (!domain || domain.status >= HttpStatus.INTERNAL_SERVER_ERROR) return this.internal();

    return { status: domain.status, code: domain.code, message: domain.message, details: {} };
  }

  private internal(): ResolvedError {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: INTERNAL_MESSAGE,
      details: {},
    };
  }

  private resolveMessage(message: unknown, source: unknown, exception: unknown): string {
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(', ');
    if (typeof source === 'string') return source;
    if (exception instanceof Error) return exception.message;
    return '요청을 처리할 수 없습니다.';
  }
}
