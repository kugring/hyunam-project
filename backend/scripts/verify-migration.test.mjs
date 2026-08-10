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

  /*
   * 테이블·컬럼 수를 손으로 적어 둔다. 스키마가 의도치 않게 움직이면 여기서 걸린다 —
   * 숫자를 올릴 때는 늘어난 만큼이 정확히 무엇인지 확인하고 함께 적는다.
   *
   * 63/613 → 64/620: P7-05에서 `PracticeComment`(컬럼 7개)를 추가했다.
   * 620 → 624: P7-02c에서 설교자(`preacher_user_id`·`preacher_name`)와
   *   갤러리 행사 기간(`event_start_date`·`event_end_date`)을 추가했다.
   */
  assert.deepEqual(result, {
    tables: 64,
    columns: 624,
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
