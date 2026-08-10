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
  const port = config.get('PORT', { infer: true });
  // LAN·외부 기기 접속을 위해 모든 인터페이스에 바인딩한다.
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
