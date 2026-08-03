import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiEnvelope<T> {
  success: true;
  data: T;
  error: null;
}

/**
 * 성공 응답을 공통 엔벨로프 { success, data, error }로 감싼다 (기술스펙 §2).
 * 에러는 AllExceptionsFilter가 별도로 같은 형태로 만든다.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiEnvelope<T>> {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<ApiEnvelope<T>> {
    return next.handle().pipe(
      map((data) => ({
        success: true as const,
        data: data ?? null,
        error: null,
      })),
    );
  }
}
