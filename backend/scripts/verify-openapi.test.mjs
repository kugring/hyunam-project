import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ID_PATTERN,
  SIGNED_AMOUNT_PATTERN,
  isBigIntPropertyName,
  parseBigIntFieldNames,
  verifyCurrentOpenApi,
  verifyOpenApiDocument,
} from './verify-openapi.mjs';

const BACKEND_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const SCHEMA_FIXTURE = `
model CafeOrder {
  id             BigInt   @id @default(autoincrement())
  cafe_account_id BigInt?
  total_amount   BigInt
  quantity       Int
  call_name      String?
}
`;

function documentWith(overrides = {}) {
  return {
    openapi: '3.0.0',
    paths: {},
    servers: [{ url: '/api' }],
    components: {
      securitySchemes: { 'access-token': { type: 'http', scheme: 'bearer' } },
      schemas: {},
    },
    ...overrides,
  };
}

function issuesFor(overrides) {
  return verifyOpenApiDocument(documentWith(overrides), SCHEMA_FIXTURE).issues;
}

test('schema.prisma에서 BigInt 필드 이름을 뽑는다', () => {
  const names = parseBigIntFieldNames(SCHEMA_FIXTURE);

  assert.deepEqual([...names].sort(), ['cafe_account_id', 'id', 'total_amount']);
  assert.equal(names.has('quantity'), false);
});

test('BigInt 필드가 없는 schema는 파싱 실패다', () => {
  assert.throws(() => parseBigIntFieldNames('model A {\n  name String\n}'), /BigInt/);
});

test('id·_id 접미사·schema BIGINT 이름을 대상으로 삼는다', () => {
  const names = parseBigIntFieldNames(SCHEMA_FIXTURE);

  assert.equal(isBigIntPropertyName('id', names), true);
  assert.equal(isBigIntPropertyName('praise_setlist_id', names), true);
  assert.equal(isBigIntPropertyName('total_amount', names), true);
  assert.equal(isBigIntPropertyName('quantity', names), false);
  assert.equal(isBigIntPropertyName('call_name', names), false);
});

test('현재 커밋된 openapi.json이 계약을 지킨다', () => {
  const result = verifyCurrentOpenApi(BACKEND_ROOT);

  assert.deepEqual(result.issues, []);
  assert.ok(result.bigIntFieldNames > 0);
});

test('BIGINT를 integer로 선언하면 잡는다', () => {
  const issues = issuesFor({
    components: {
      securitySchemes: { 'access-token': { type: 'http', scheme: 'bearer' } },
      schemas: { Order: { properties: { id: { type: 'integer' } } } },
    },
  });

  assert.equal(issues.length, 1);
  assert.match(issues[0], /type string이어야 합니다/);
});

test('pattern이 없거나 다르면 잡는다', () => {
  const missing = issuesFor({
    components: {
      securitySchemes: { 'access-token': { type: 'http', scheme: 'bearer' } },
      schemas: { Order: { properties: { total_amount: { type: 'string' } } } },
    },
  });
  const wrong = issuesFor({
    components: {
      securitySchemes: { 'access-token': { type: 'http', scheme: 'bearer' } },
      schemas: { Order: { properties: { total_amount: { type: 'string', pattern: '^.*$' } } } },
    },
  });

  assert.match(missing[0], /pattern/);
  assert.match(wrong[0], /pattern/);
});

test('nullable 문자열과 배열 items를 허용한다', () => {
  const issues = issuesFor({
    components: {
      securitySchemes: { 'access-token': { type: 'http', scheme: 'bearer' } },
      schemas: {
        Order: {
          properties: {
            cafe_account_id: { type: 'string', pattern: ID_PATTERN, nullable: true },
            total_amount: { type: 'string', pattern: SIGNED_AMOUNT_PATTERN },
            option_ids: { type: 'array', items: { type: 'string', pattern: ID_PATTERN } },
          },
        },
      },
    },
  });

  assert.deepEqual(issues, []);
});

test('inline body schema와 중첩 property도 검사한다', () => {
  const issues = issuesFor({
    paths: {
      '/jraum/orders/point': {
        post: {
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  properties: {
                    lines: {
                      type: 'array',
                      items: { properties: { id: { type: 'number' } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  assert.equal(issues.length, 1);
  assert.match(issues[0], /items/);
});

test('route parameter도 검사한다', () => {
  const issues = issuesFor({
    paths: {
      '/jraum/orders/{id}': {
        get: {
          parameters: [{ name: 'id', in: 'path', schema: { type: 'integer' } }],
        },
      },
    },
  });

  assert.equal(issues.length, 1);
  assert.match(issues[0], /parameters/);
});

test('$ref property는 가리키는 schema에서 검사한다', () => {
  const issues = issuesFor({
    components: {
      securitySchemes: { 'access-token': { type: 'http', scheme: 'bearer' } },
      schemas: { Order: { properties: { id: { $ref: '#/components/schemas/Id' } } } },
    },
  });

  assert.deepEqual(issues, []);
});

test('servers·경로 prefix·보안 스키마 위반을 잡는다', () => {
  const result = verifyOpenApiDocument(
    {
      paths: { '/api/auth/me': { get: {} } },
      servers: [],
      components: { schemas: {} },
    },
    SCHEMA_FIXTURE,
  );

  assert.equal(result.issues.length, 3);
  assert.match(result.issues.join('\n'), /servers/);
  assert.match(result.issues.join('\n'), /전역 prefix/);
  assert.match(result.issues.join('\n'), /보안 스키마/);
});
