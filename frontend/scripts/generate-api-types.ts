/**
 * backend/openapi.json → frontend/src/lib/api/schema.d.ts
 *
 * openapi-typescript는 TypeScript 5 peer를 요구하므로
 * tools/openapi-codegen 전용 node_modules로 실행한다.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const TOOLS = join(ROOT, 'tools', 'openapi-codegen');
const BIN = join(TOOLS, 'node_modules', 'openapi-typescript', 'bin', 'cli.js');
const OPENAPI = join(ROOT, '..', 'backend', 'openapi.json');
const OUT = join(ROOT, 'src', 'lib', 'api', 'schema.d.ts');

function ensureTooling() {
  if (existsSync(BIN)) return;
  const lock = join(TOOLS, 'package-lock.json');
  const args = existsSync(lock) ? ['ci'] : ['install'];
  execFileSync('npm', args, { cwd: TOOLS, stdio: 'inherit', shell: true });
}

ensureTooling();
mkdirSync(dirname(OUT), { recursive: true });
execFileSync(process.execPath, [BIN, OPENAPI, '-o', OUT], {
  cwd: ROOT,
  stdio: 'inherit',
});
console.log(`wrote ${OUT}`);
