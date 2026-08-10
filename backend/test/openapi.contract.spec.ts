import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { Test } from '@nestjs/testing';
import type { OpenAPIObject } from '@nestjs/swagger';

import { AppModule } from '@/app.module';
import {
  ACCESS_TOKEN_SECURITY_SCHEME,
  OPENAPI_SERVER_URL,
  OPENAPI_VERSION,
  buildOpenApiDocument,
} from '@/common/http';

const OPENAPI_PATH = resolve(__dirname, '..', 'openapi.json');

async function currentDocument(): Promise<OpenAPIObject> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  const document = buildOpenApiDocument(app);
  await app.close();

  return JSON.parse(JSON.stringify(document)) as OpenAPIObject;
}

describe('openapi.json', () => {
  it('커밋된 문서가 현재 코드와 같다', async () => {
    const document = await currentDocument();
    const committed = JSON.parse(readFileSync(OPENAPI_PATH, 'utf8')) as OpenAPIObject;

    // 어긋나면 `npm --prefix backend run openapi:generate`를 실행한다.
    expect(document).toEqual(committed);
  });

  it('전역 prefix는 servers 한 곳에만 있고 경로에는 없다', async () => {
    const document = await currentDocument();

    expect(document.servers).toEqual([{ url: OPENAPI_SERVER_URL }]);
    expect(Object.keys(document.paths).filter((path) => path.startsWith('/api/'))).toEqual([]);
  });

  it('access token 보안 스키마와 버전을 선언한다', async () => {
    const document = await currentDocument();

    expect(document.info.version).toBe(OPENAPI_VERSION);
    expect(document.components?.securitySchemes?.[ACCESS_TOKEN_SECURITY_SCHEME]).toMatchObject({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });
  });
});
