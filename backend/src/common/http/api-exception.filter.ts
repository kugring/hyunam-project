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

const STATUS_CODES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'INVALID_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
};

type ExplicitError = { code?: unknown; message?: unknown; details?: unknown };

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();
    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const source = isHttp ? exception.getResponse() : undefined;
    const explicit = typeof source === 'object' && source !== null ? (source as ExplicitError) : {};
    const internal = status >= 500;

    if (internal) this.logger.error(exception);

    const body: ApiErrorBody = {
      error: {
        code:
          typeof explicit.code === 'string'
            ? explicit.code
            : (STATUS_CODES[status] ?? 'INTERNAL_SERVER_ERROR'),
        message: internal
          ? '서버에서 요청을 처리하지 못했습니다.'
          : this.resolveMessage(explicit.message, source, exception),
        details: internal ? {} : (explicit.details ?? {}),
      },
      meta: { request_id: request.requestId },
    };

    response.status(status).json(serializeBigInt(body));
  }

  private resolveMessage(message: unknown, source: unknown, exception: unknown): string {
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(', ');
    if (typeof source === 'string') return source;
    if (exception instanceof Error) return exception.message;
    return '요청을 처리할 수 없습니다.';
  }
}
