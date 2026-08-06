import { BadRequestException, type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ValidationError } from 'class-validator';

import type { AppEnvironment } from '@/common/config';

import { ApiExceptionFilter } from './api-exception.filter';
import { ApiResponseInterceptor } from './api-response.interceptor';
import { DomainErrorRegistry } from './domain-error.registry';
import { requestIdMiddleware } from './request-id.middleware';

export function configureHttpApp(app: INestApplication): void {
  const config = app.get<ConfigService<AppEnvironment, true>>(ConfigService);
  const origins = [
    ...new Set(
      config
        .get('CORS_ORIGINS', { infer: true })
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ];

  app.use(requestIdMiddleware);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: origins, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
      whitelist: true,
      exceptionFactory: (errors: ValidationError[]) =>
        new BadRequestException({
          code: 'VALIDATION_FAILED',
          message: '요청값을 확인해 주세요.',
          details: { errors },
        }),
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter(app.get(DomainErrorRegistry)));
  app.useGlobalInterceptors(new ApiResponseInterceptor());
}
