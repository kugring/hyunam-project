import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function normalizeHost(hostname) {
  return hostname.replace(/^\[|\]$/g, '').toLowerCase();
}

export function validateAllowlist(allowlist) {
  if (!Array.isArray(allowlist.hosts) || !Array.isArray(allowlist.databaseNames)) {
    throw new Error('테스트 DB allowlist 형식이 올바르지 않습니다.');
  }

  if (allowlist.hosts.length === 0 || allowlist.databaseNames.length === 0) {
    throw new Error('테스트 DB allowlist는 비어 있을 수 없습니다.');
  }

  for (const host of allowlist.hosts) {
    if (!LOOPBACK_HOSTS.has(normalizeHost(host))) {
      throw new Error(`loopback이 아닌 DB host는 allowlist에 둘 수 없습니다: ${host}`);
    }
  }

  for (const databaseName of allowlist.databaseNames) {
    if (!/^[a-z0-9_]+_test$/i.test(databaseName)) {
      throw new Error(`테스트 전용 이름이 아닌 database는 허용할 수 없습니다: ${databaseName}`);
    }
  }
}

export function assertSafeTestDatabase({ nodeEnv, databaseUrl, allowlist }) {
  validateAllowlist(allowlist);

  if (nodeEnv !== 'test') {
    throw new Error('DB 명령은 NODE_ENV=test에서만 허용됩니다.');
  }

  if (!databaseUrl) {
    throw new Error('DATABASE_URL이 없습니다.');
  }

  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL 형식이 올바르지 않습니다.');
  }

  if (parsed.protocol !== 'mysql:') {
    throw new Error('테스트 DB는 mysql 프로토콜만 허용됩니다.');
  }

  const host = normalizeHost(parsed.hostname);
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, ''));

  if (!allowlist.hosts.map(normalizeHost).includes(host)) {
    throw new Error(`허용되지 않은 테스트 DB host입니다: ${host}`);
  }

  if (!allowlist.databaseNames.includes(databaseName)) {
    throw new Error(`허용되지 않은 테스트 database입니다: ${databaseName}`);
  }

  return { host, databaseName };
}

function isMain() {
  return process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
}

if (isMain()) {
  const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const allowlist = JSON.parse(
    readFileSync(resolve(backendRoot, 'config', 'test-database-allowlist.json'), 'utf8'),
  );

  try {
    const target = assertSafeTestDatabase({
      nodeEnv: process.env.NODE_ENV,
      databaseUrl: process.env.DATABASE_URL,
      allowlist,
    });
    console.log(`테스트 DB 안전 검사 통과: ${target.host}/${target.databaseName}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
