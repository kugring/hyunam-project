import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import type { ApiSuccess, RequestWithId } from './api-contract';
import { serializeBigInt } from './bigint.serializer';

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithId>();

    return next.handle().pipe(
      map((data): ApiSuccess<unknown> => ({
        data: serializeBigInt(data ?? null),
        meta: { request_id: request.requestId },
      })),
    );
  }
}
