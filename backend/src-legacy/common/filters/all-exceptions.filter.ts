import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ResponseCode } from '../response-code';

/**
 * 모든 예외를 공통 엔벨로프 { success:false, data:null, error:{ code, message } }로 변환.
 * AppException은 code를 그대로, 일반 HttpException은 상태코드→코드 매핑, 그 외는 INTERNAL.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: string = ResponseCode.INTERNAL;
    let message = '서버 오류가 발생했습니다.';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'object' && payload !== null) {
        const p = payload as Record<string, unknown>;
        code = (p.code as string) ?? this.statusToCode(status);
        message = Array.isArray(p.message)
          ? (p.message as string[]).join(', ')
          : ((p.message as string) ?? message);
      } else {
        code = this.statusToCode(status);
        message = String(payload);
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    }

    res.status(status).json({
      success: false,
      data: null,
      error: { code, message },
    });
  }

  private statusToCode(status: number): string {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return ResponseCode.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return ResponseCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ResponseCode.NOT_FOUND;
      case HttpStatus.CONFLICT:
        return ResponseCode.CONFLICT;
      case HttpStatus.BAD_REQUEST:
        return ResponseCode.VALIDATION;
      default:
        return ResponseCode.INTERNAL;
    }
  }
}
