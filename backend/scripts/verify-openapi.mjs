import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** 기술스펙 §2. 음수가 허용되는 회계 표시값만 부호를 받는다. */
export const ID_PATTERN = '^[0-9]+$';
export const SIGNED_AMOUNT_PATTERN = '^-?[0-9]+$';
export const ALLOWED_PATTERNS = [ID_PATTERN, SIGNED_AMOUNT_PATTERN];

export const OPENAPI_SERVER_URL = '/api';
export const ACCESS_TOKEN_SECURITY_SCHEME = 'access-token';

/**
 * BIGINT 이름 목록을 손으로 적으면 스키마가 바뀔 때 드리프트한다.
 * `schema.prisma`의 `BigInt` 선언에서 뽑는다.
 */
export function parseBigIntFieldNames(schema) {
  const names = new Set();
  for (const line of schema.split(/\r?\n/)) {
    const match = line.match(/^\s+([a-z][a-z0-9_]*)\s+BigInt\b/);
    if (match) names.add(match[1]);
  }
  if (names.size === 0) throw new Error('schema.prisma에서 BigInt 필드를 찾지 못했습니다.');
  return names;
}

export function isBigIntPropertyName(name, bigIntFieldNames) {
  return name === 'id' || name.endsWith('_id') || bigIntFieldNames.has(name);
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * `type: array`면 items가 규약을 지키면 된다.
 * `$ref`는 가리키는 schema가 따로 검사되므로 여기서 통과시킨다.
 */
function checkBigIntSchema(name, schema, location, issues) {
  if (!isPlainObject(schema)) {
    issues.push(`${location} ${name}: schema가 object가 아닙니다.`);
    return;
  }
  if (typeof schema.$ref === 'string') return;

  if (schema.type === 'array') {
    checkBigIntSchema(name, schema.items, `${location} items`, issues);
    return;
  }

  if (schema.type !== 'string') {
    issues.push(`${location} ${name}: BIGINT는 type string이어야 합니다. 현재 ${String(schema.type)}`);
    return;
  }
  if (!ALLOWED_PATTERNS.includes(schema.pattern)) {
    issues.push(
      `${location} ${name}: BIGINT는 pattern ${ALLOWED_PATTERNS.join(' 또는 ')}가 필요합니다. 현재 ${String(schema.pattern)}`,
    );
  }
}

/**
 * property는 `components.schemas` 밖에도 있다.
 * inline body schema, items, allOf, additionalProperties 어디든 나오므로 문서 전체를 훑는다.
 */
function walk(node, path, bigIntFieldNames, issues) {
  if (Array.isArray(node)) {
    node.forEach((item, index) => walk(item, `${path}[${index}]`, bigIntFieldNames, issues));
    return;
  }
  if (!isPlainObject(node)) return;

  if (isPlainObject(node.properties)) {
    for (const [name, schema] of Object.entries(node.properties)) {
      if (isBigIntPropertyName(name, bigIntFieldNames)) {
        checkBigIntSchema(name, schema, `${path}.properties`, issues);
      }
    }
  }

  if (Array.isArray(node.parameters)) {
    for (const parameter of node.parameters) {
      if (!isPlainObject(parameter) || typeof parameter.name !== 'string') continue;
      if (isBigIntPropertyName(parameter.name, bigIntFieldNames)) {
        checkBigIntSchema(parameter.name, parameter.schema, `${path}.parameters`, issues);
      }
    }
  }

  for (const [key, value] of Object.entries(node)) {
    walk(value, `${path}.${key}`, bigIntFieldNames, issues);
  }
}

function verifyEnvelope(document, issues) {
  const servers = document.servers;
  if (!Array.isArray(servers) || servers.length !== 1 || servers[0]?.url !== OPENAPI_SERVER_URL) {
    issues.push(`servers는 [{ url: "${OPENAPI_SERVER_URL}" }] 하나여야 합니다.`);
  }

  for (const path of Object.keys(document.paths ?? {})) {
    if (path.startsWith(`${OPENAPI_SERVER_URL}/`)) {
      issues.push(`경로에 전역 prefix가 들어갔습니다: ${path}`);
    }
  }

  const scheme = document.components?.securitySchemes?.[ACCESS_TOKEN_SECURITY_SCHEME];
  if (!isPlainObject(scheme) || scheme.scheme !== 'bearer') {
    issues.push(`보안 스키마 ${ACCESS_TOKEN_SECURITY_SCHEME}(bearer)가 없습니다.`);
  }
}

export function verifyOpenApiDocument(document, schema) {
  const bigIntFieldNames = parseBigIntFieldNames(schema);
  const issues = [];

  verifyEnvelope(document, issues);
  walk(document.paths ?? {}, 'paths', bigIntFieldNames, issues);
  walk(document.components?.schemas ?? {}, 'components.schemas', bigIntFieldNames, issues);

  return {
    issues,
    routes: Object.keys(document.paths ?? {}).length,
    schemas: Object.keys(document.components?.schemas ?? {}).length,
    bigIntFieldNames: bigIntFieldNames.size,
  };
}

export function verifyCurrentOpenApi(backendRoot) {
  const document = JSON.parse(readFileSync(resolve(backendRoot, 'openapi.json'), 'utf8'));
  const schema = readFileSync(resolve(backendRoot, 'prisma', 'schema.prisma'), 'utf8');
  return verifyOpenApiDocument(document, schema);
}

function isMain() {
  return process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMain()) {
  const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const result = verifyCurrentOpenApi(backendRoot);
    if (result.issues.length > 0) {
      console.error(result.issues.join('\n'));
      process.exitCode = 1;
    } else {
      console.log(
        `OpenAPI 계약 검증 통과: 라우트 ${result.routes}개, schema ${result.schemas}개, BIGINT 이름 ${result.bigIntFieldNames}개`,
      );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
