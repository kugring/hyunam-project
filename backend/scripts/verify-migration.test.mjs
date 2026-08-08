import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseMigrationTables,
  parseSchemaTables,
  REQUIRED_ACTIVE_UNIQUES,
  REQUIRED_PLAIN_UNIQUES,
  REQUIRED_CHECKS,
  REQUIRED_LEDGER_UNIQUES,
  REQUIRED_ORDER_UNIQUES,
  REQUIRED_REQUEST_UNIQUES,
  validateMigrationArtifacts,
  verifyCurrentMigration,
} from './verify-migration.mjs';

test('현재 init migration과 seed 정적 계약을 검증한다', async () => {
  const result = await verifyCurrentMigration();

  assert.deepEqual(result, {
    tables: 63,
    columns: 613,
    checks: REQUIRED_CHECKS.length,
    activeUniques: REQUIRED_ACTIVE_UNIQUES.length,
    plainUniques: REQUIRED_PLAIN_UNIQUES.length,
    ledgerUniques: REQUIRED_LEDGER_UNIQUES.length,
    orderUniques: REQUIRED_ORDER_UNIQUES.length,
    requestUniques: REQUIRED_REQUEST_UNIQUES.length,
  });
});

test('schema map과 migration CREATE TABLE 이름을 파싱한다', () => {
  assert.deepEqual(parseSchemaTables('model User {\n  @@map("users")\n}'), ['users']);
  assert.deepEqual(parseMigrationTables('CREATE TABLE `users` (`id` BIGINT);'), ['users']);
});

test('위험 DDL과 허용 목록 밖 seed를 거부한다', () => {
  const errors = validateMigrationArtifacts({
    schema: 'model User {\n  @@map("users")\n}',
    sql: 'DROP TABLE `users`;',
    lock: 'provider = "sqlite"',
    seedData: {
      church_positions: [{ code: 'UNKNOWN', authority_level: 1 }],
      cafe_settings: [{ key: 'tts_voice', value: 'secret' }],
    },
    seedSource: '',
  });

  assert.ok(errors.some((error) => error.includes('금지 SQL')));
  assert.ok(errors.some((error) => error.includes('허용 목록 밖')));
  assert.ok(errors.some((error) => error.includes('CafeLedgerAccount seed')));
  assert.ok(errors.some((error) => error.includes('미확정 TTS')));
  assert.ok(errors.some((error) => error.includes('provider')));
});
