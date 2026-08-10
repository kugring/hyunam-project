/**
 * OpenAPI → 클라이언트 타입 어긋남 검사.
 *
 * backend/openapi.json을 재생성한 결과와 frontend/src/lib/api/schema.d.ts를 대조한다.
 * 어긋나면 `npm run generate:api` 후 커밋하도록 안내한다.
 *
 * 실행: npm run verify:api
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const TOOLS = join(ROOT, 'tools', 'openapi-codegen');
const BIN = join(TOOLS, 'node_modules', 'openapi-typescript', 'bin', 'cli.js');
const OPENAPI = join(ROOT, '..', 'backend', 'openapi.json');
const COMMITTED = join(ROOT, 'src', 'lib', 'api', 'schema.d.ts');

function ensureTooling() {
  if (existsSync(BIN)) return;
  const lock = join(TOOLS, 'package-lock.json');
  const args = existsSync(lock) ? ['ci'] : ['install'];
  execFileSync('npm', args, { cwd: TOOLS, stdio: 'inherit', shell: true });
}

ensureTooling();

if (!existsSync(COMMITTED)) {
  console.error(
    'frontend/src/lib/api/schema.d.ts가 없습니다.\n' +
      '  npm --prefix frontend run generate:api',
  );
  process.exit(1);
}

const tempDir = mkdtempSync(join(tmpdir(), 'hyunam-api-types-'));
const generated = join(tempDir, 'schema.d.ts');

try {
  execFileSync(process.execPath, [BIN, OPENAPI, '-o', generated], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const expected = readFileSync(COMMITTED, 'utf8');
  const actual = readFileSync(generated, 'utf8');

  if (expected !== actual) {
    console.error(
      'frontend/src/lib/api/schema.d.ts가 backend/openapi.json과 어긋납니다.\n' +
        '  npm --prefix frontend run generate:api\n' +
        '를 실행한 뒤 변경분을 커밋하세요.',
    );
    process.exit(1);
  }

  console.log('OpenAPI 클라이언트 타입 검증 통과');
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
