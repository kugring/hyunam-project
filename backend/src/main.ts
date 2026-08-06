import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import type { AppEnvironment } from './common/config';
import { configureHttpApp, configureOpenApi } from './common/http';
import { configureRealtimeApp } from './common/realtime';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureHttpApp(app);
  await configureRealtimeApp(app);

  const config = app.get<ConfigService<AppEnvironment, true>>(ConfigService);
  configureOpenApi(app, config.get('NODE_ENV', { infer: true }));
  await app.listen(config.get('PORT', { infer: true }));
}

void bootstrap();
