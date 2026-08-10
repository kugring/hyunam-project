import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Windows PowerShell에는 `VAR=x cmd` 문법이 없다. 셸에 기대지 않고 여기서 정한다.
 * test 환경은 `PrismaService`가 `$connect`를 건너뛰고 환경 스키마도 필수값을 완화한다.
 */
process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';

async function main(): Promise<void> {
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('@/app.module');
  const { buildOpenApiDocument } = await import('@/common/http');

  const app = await NestFactory.create(AppModule, { logger: false });
  await app.init();
  const document = buildOpenApiDocument(app);
  await app.close();

  const target = resolve(__dirname, '..', 'openapi.json');
  writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`, 'utf8');

  console.log(`openapi.json 생성 완료: 라우트 ${Object.keys(document.paths).length}개`);
}

void main();
