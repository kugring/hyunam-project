import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const port = Number.parseInt(process.env.PORT ?? '4000', 10);

  app.setGlobalPrefix('api');
  await app.listen(port);
}

void bootstrap();
