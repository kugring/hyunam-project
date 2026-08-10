import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

import { parsePrismaSchema } from './verify-schema.mjs';

const PRISMA_SCALARS = new Set([
  'BigInt',
  'Boolean',
  'Bytes',
  'DateTime',
  'Decimal',
  'Float',
  'Int',
  'Json',
  'String',
]);

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const REQUIRED_CHECKS = [
  'chk_user_permission_grants_scope',
  'chk_user_permission_grants_distinct_users',
  'chk_cafe_accounts_owner',
  'chk_cafe_accounts_keeper',
  'chk_cafe_ledger_entries_amount_positive',
  'chk_point_charge_requests_amount',
  'chk_cafe_orders_payment_owner',
  'chk_church_media_source',
  'chk_church_media_preacher',
  'chk_galleries_event_period',
  'chk_cues_kind_payload',
  'chk_track_steps_part_or_label',
  'chk_track_steps_repeat_count',
];

export const REQUIRED_LEDGER_UNIQUES = [
  'cafe_ledger_accounts_cafe_wallet_id_key',
  'cafe_ledger_transactions_reversal_of_transaction_id_key',
];

export const REQUIRED_ORDER_UNIQUES = [
  'cafe_orders_idempotency_key_key',
  'cafe_order_status_histories_idempotency_key_key',
];

export const REQUIRED_REQUEST_UNIQUES = [
  'cash_order_requests_resolution_idempotency_key_key',
  'point_charge_requests_resolution_idempotency_key_key',
  'point_charge_requests_ledger_transaction_id_key',
];

/** 활성 조건 없는 일반 unique. 해당 행은 소프트 삭제하지 않는다. */
export const REQUIRED_PLAIN_UNIQUES = ['uq_practice_item_versions_number'];

export const REQUIRED_ACTIVE_UNIQUES = [
  'uq_user_oauth_accounts_active_provider_account',
  'uq_user_permission_grants_active_grant',
  'uq_worship_teams_active_team',
  'uq_departments_active_team',
  'uq_others_active_team',
  'uq_worship_team_members_active_user',
  'uq_session_roles_active_name',
  'uq_set_lists_active_praise',
  'uq_cues_active_sort',
  'uq_track_steps_active_sort',
  'uq_lineups_active_praise',
  'uq_lineup_slots_active_role_user',
  'uq_availabilities_active_user_date',
  'uq_song_aliases_active_title',
  'uq_rendition_scores_active_sort',
  'uq_parts_active_sort',
  'uq_tags_active_name_kind',
  'uq_song_tags_active_pair',
  'uq_department_members_active_user',
  'uq_other_members_active_user',
  'uq_cafe_accounts_active_user',
  'uq_cafe_accounts_active_team',
  'uq_cafe_accounts_active_pin',
  'uq_cafe_ledger_accounts_active_system_type',
  'uq_cafe_menu_option_groups_active_pair',
  'uq_practice_room_items_active_cue',
];

const EXPECTED_POSITIONS = new Map([
  ['SENIOR_PASTOR', 100],
  ['PASTOR', 90],
  ['EVANGELIST', 80],
  ['ELDER', 70],
  ['KWONSA', 60],
  ['ORDAINED_DEACON', 55],
  ['DEACON', 50],
  ['MEMBER', 10],
]);

const EXPECTED_LEDGER_ACCOUNTS = new Map([
  ['POINT_ISSUANCE', '포인트 발행'],
  ['SALES_CLEARING', '매출 정산'],
  ['ADJUSTMENT', '수동 조정'],
]);

const EXPECTED_SETTINGS = new Map([
  ['pin_account_max_attempts', 5],
  ['pin_account_lock_seconds', 300],
  ['pin_kiosk_max_attempts', 20],
  ['pin_kiosk_window_seconds', 300],
  ['point_charge_min_amount', 1000],
  ['point_charge_max_amount', 1000000],
  ['point_charge_unit', 100],
  ['weekly_free_week_start', 'SUNDAY'],
]);

export function parseSchemaTables(schema) {
  return [...schema.matchAll(/@@map\("([^"]+)"\)/g)].map((match) => match[1]);
}

export function parseMigrationTables(sql) {
  return [...sql.matchAll(/CREATE TABLE `([^`]+)`/g)].map((match) => match[1]);
}

export function parseSchemaTableColumns(schema) {
  const parsed = parsePrismaSchema(schema);
  const tables = new Map();

  for (const match of schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    const modelName = match[1];
    const tableMatch = match[2].match(/@@map\("([^"]+)"\)/);
    if (tableMatch === null) continue;

    const fields = parsed.models.get(modelName) ?? new Map();
    const physicalColumns = [...fields.entries()]
      .filter(
        ([, field]) =>
          !field.list && (PRISMA_SCALARS.has(field.type) || parsed.enums.has(field.type)),
      )
      .map(([name]) => name);

    tables.set(tableMatch[1], physicalColumns);
  }

  return tables;
}

function parseMigrationTableColumns(tableBlock) {
  return [...tableBlock.matchAll(/^\s*`([^`]+)`\s+/gm)].map((match) => match[1]);
}

function duplicates(values) {
  return values.filter((value, index) => values.indexOf(value) !== index);
}

function compareExactKeys(actualEntries, expected, label, errors) {
  const actual = new Map(actualEntries);

  for (const [key, value] of expected) {
    if (!actual.has(key)) {
      errors.push(`${label} 누락: ${key}`);
    } else if (actual.get(key) !== value) {
      errors.push(`${label} 값 불일치: ${key}`);
    }
  }

  for (const key of actual.keys()) {
    if (!expected.has(key)) {
      errors.push(`${label} 허용 목록 밖 항목: ${key}`);
    }
  }
}

/**
 * migration SQL을 순서대로 재생해 각 테이블의 **최종 모양**을 만든다.
 *
 * init 하나뿐일 때는 `CREATE TABLE` 본문만 읽으면 됐다. 증분 migration이 생기면서
 * `ALTER TABLE ... ADD COLUMN`으로 늘어난 컬럼이 "누락"으로 잡히기 시작했다 —
 * 검증기가 DB가 보는 것과 같은 결과를 봐야 대조가 성립한다.
 *
 * DROP COLUMN은 아직 다루지 않는다. 컬럼을 지우는 migration이 생기면 그때 넣는다 —
 * 없는 경우를 미리 지원하면 맞는지 확인할 방법이 없다.
 */
export function buildTableBlocks(sql) {
  const blocks = new Map(
    [...sql.matchAll(/CREATE TABLE `([^`]+)` \(([\s\S]*?)\) DEFAULT CHARACTER SET/g)].map(
      (match) => [match[1], match[2]],
    ),
  );

  for (const statement of sql.split(';')) {
    const target = /ALTER TABLE `([^`]+)`/.exec(statement);
    if (target === null) continue;
    /*
     * `GENERATED ALWAYS AS`는 건너뛴다. 활성 unique용 DB 전용 컬럼이라
     * schema.prisma에는 없는 게 정상이고(Prisma가 모른다), 접어 넣으면
     * "schema 밖 migration 컬럼"으로 잡힌다. 그쪽은 REQUIRED_ACTIVE_UNIQUES가 본다.
     */
    const added = [...statement.matchAll(/ADD COLUMN `([^`]+)`([^,\n]*)/g)].filter(
      (match) => !/GENERATED ALWAYS AS/i.test(match[0]),
    );
    if (added.length === 0) continue;
    const existing = blocks.get(target[1]);
    if (existing === undefined) continue;
    const lines = added.map((m) => `    \`${m[1]}\`${m[2]},`).join('\n');
    blocks.set(target[1], `${existing}\n${lines}`);
  }

  return blocks;
}

export function validateMigrationArtifacts({ schema, sql, lock, seedData, seedSource }) {
  const errors = [];
  const schemaTables = parseSchemaTables(schema);
  const migrationTables = parseMigrationTables(sql);
  const schemaSet = new Set(schemaTables);
  const migrationSet = new Set(migrationTables);

  if (schemaTables.length !== 64) {
    errors.push(`Prisma table 수 불일치: ${schemaTables.length}`);
  }

  for (const duplicate of new Set(duplicates(migrationTables))) {
    errors.push(`migration 중복 CREATE TABLE: ${duplicate}`);
  }

  for (const table of schemaSet) {
    if (!migrationSet.has(table)) {
      errors.push(`migration table 누락: ${table}`);
    }
  }

  for (const table of migrationSet) {
    if (!schemaSet.has(table)) {
      errors.push(`schema 밖 migration table: ${table}`);
    }
  }

  const tableBlocks = buildTableBlocks(sql);
  const schemaColumns = parseSchemaTableColumns(schema);
  const physicalColumnCount = [...schemaColumns.values()].reduce(
    (sum, columns) => sum + columns.length,
    0,
  );

  if (physicalColumnCount !== 624) {
    errors.push(`Prisma 물리 컬럼 수 불일치: ${physicalColumnCount}`);
  }

  for (const [table, expectedColumns] of schemaColumns) {
    const block = tableBlocks.get(table);
    if (block === undefined) continue;
    const actualColumns = parseMigrationTableColumns(block);
    const actualSet = new Set(actualColumns);
    const expectedSet = new Set(expectedColumns);

    for (const column of expectedSet) {
      if (!actualSet.has(column)) {
        errors.push(`${table} migration 컬럼 누락: ${column}`);
      }
    }

    for (const column of actualSet) {
      if (!expectedSet.has(column)) {
        errors.push(`${table} schema 밖 migration 컬럼: ${column}`);
      }
    }
  }

  for (const table of schemaSet) {
    const block = tableBlocks.get(table);
    if (block === undefined) {
      errors.push(`CREATE TABLE 본문 파싱 실패: ${table}`);
      continue;
    }

    for (const column of ['created_at', 'updated_at', 'deleted_at']) {
      if (!block.includes(`\`${column}\``)) {
        errors.push(`${table} 공통 컬럼 누락: ${column}`);
      }
    }
  }

  for (const constraint of REQUIRED_CHECKS) {
    if (!sql.includes(`CONSTRAINT \`${constraint}\` CHECK`)) {
      errors.push(`CHECK 누락: ${constraint}`);
    }
  }

  for (const index of REQUIRED_PLAIN_UNIQUES) {
    if (!sql.includes(`UNIQUE INDEX \`${index}\``)) {
      errors.push(`일반 unique 누락: ${index}`);
    }
  }
  for (const index of REQUIRED_ACTIVE_UNIQUES) {
    if (!sql.includes(`UNIQUE INDEX \`${index}\``)) {
      errors.push(`활성 unique 누락: ${index}`);
    }
  }

  for (const index of REQUIRED_LEDGER_UNIQUES) {
    if (!sql.includes(`UNIQUE INDEX \`${index}\``)) {
      errors.push(`원장 unique 누락: ${index}`);
    }
  }

  for (const index of REQUIRED_ORDER_UNIQUES) {
    if (!sql.includes(`UNIQUE INDEX \`${index}\``)) {
      errors.push(`주문 unique 누락: ${index}`);
    }
  }

  for (const index of REQUIRED_REQUEST_UNIQUES) {
    if (!sql.includes(`UNIQUE INDEX \`${index}\``)) {
      errors.push(`요청 unique 누락: ${index}`);
    }
  }

  if (
    !sql.includes(
      'GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL THEN 1 ELSE NULL END) STORED',
    )
  ) {
    errors.push('활성 행 generated marker 누락');
  }

  if (!sql.includes('GENERATED ALWAYS AS (COALESCE(`scope_id`, 0)) STORED')) {
    errors.push('permission scope_id 정규화 generated column 누락');
  }

  if (
    !sql.includes(
      "ADD COLUMN `active_system_account_type` VARCHAR(32) GENERATED ALWAYS AS (CASE WHEN `deleted_at` IS NULL AND `account_type` <> 'CUSTOMER_WALLET' THEN `account_type` ELSE NULL END) STORED",
    )
  ) {
    errors.push('활성 시스템 원장 계정 유형 generated column 누락');
  }

  const forbiddenSql = [
    /DROP\s+DATABASE/i,
    /DROP\s+TABLE/i,
    /TRUNCATE\s+/i,
    /DELETE\s+FROM/i,
    /CREATE\s+DATABASE/i,
    /ON\s+DELETE\s+CASCADE/i,
  ];
  for (const pattern of forbiddenSql) {
    if (pattern.test(sql)) {
      errors.push(`금지 SQL 발견: ${pattern.source}`);
    }
  }

  if (!/^provider\s*=\s*"mysql"\s*$/m.test(lock)) {
    errors.push('migration lock provider가 mysql이 아님');
  }

  const positions = Array.isArray(seedData.church_positions)
    ? seedData.church_positions.map((item) => [item.code, item.authority_level])
    : [];
  compareExactKeys(positions, EXPECTED_POSITIONS, 'ChurchPosition seed', errors);

  const ledgerAccounts = Array.isArray(seedData.cafe_ledger_accounts)
    ? seedData.cafe_ledger_accounts.map((item) => [item.account_type, item.name])
    : [];
  compareExactKeys(
    ledgerAccounts,
    EXPECTED_LEDGER_ACCOUNTS,
    'CafeLedgerAccount seed',
    errors,
  );

  const settings = Array.isArray(seedData.cafe_settings)
    ? seedData.cafe_settings.map((item) => [item.key, item.value])
    : [];
  compareExactKeys(settings, EXPECTED_SETTINGS, 'CafeSetting seed', errors);

  for (const position of seedData.church_positions ?? []) {
    if (typeof position.name !== 'string' || position.name.length === 0) {
      errors.push(`ChurchPosition 표시명 누락: ${position.code ?? 'unknown'}`);
    }
    if (!Number.isInteger(position.display_order) || position.display_order <= 0) {
      errors.push(`ChurchPosition display_order 오류: ${position.code ?? 'unknown'}`);
    }
  }

  const serializedSeed = JSON.stringify(seedData);
  if (/tts_|password|secret|credential|oauth/i.test(serializedSeed)) {
    errors.push('seed에 미확정 TTS 또는 비밀 항목 포함');
  }

  for (const marker of [
    'churchPosition.upsert',
    'cafeSetting.upsert',
    'cafeLedgerAccount.findFirst',
    'cafeLedgerAccount.create',
    'cafeLedgerAccount.update',
    'deleted_at: null',
    'prisma.$transaction',
  ]) {
    if (!seedSource.includes(marker)) {
      errors.push(`seed runner 필수 동작 누락: ${marker}`);
    }
  }

  return errors;
}

export async function verifyCurrentMigration() {
  const migrationRoot = path.join(backendRoot, 'prisma', 'migrations');
  const migrationDirectories = (await readdir(migrationRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  /*
   * 이름 순 = 적용 순이다(Prisma가 timestamp 접두사를 붙인다). 전부 이어 붙여
   * DB가 보는 최종 모양으로 대조한다 — 전에는 init 하나로 못 박아 뒀는데,
   * "스키마 변경을 그때그때 올린다"로 정하면서 그 계약이 틀리게 됐다.
   */
  if (!migrationDirectories.includes('20260804000000_init')) {
    throw new Error(`init migration 없음: ${migrationDirectories.join(', ')}`);
  }
  migrationDirectories.sort();

  const [schema, lock, seedText, seedSource, ...migrationSqls] = await Promise.all([
    readFile(path.join(backendRoot, 'prisma', 'schema.prisma'), 'utf8'),
    readFile(path.join(migrationRoot, 'migration_lock.toml'), 'utf8'),
    readFile(path.join(backendRoot, 'prisma', 'seed-data.json'), 'utf8'),
    readFile(path.join(backendRoot, 'prisma', 'seed.ts'), 'utf8'),
    ...migrationDirectories.map((name) =>
      readFile(path.join(migrationRoot, name, 'migration.sql'), 'utf8'),
    ),
  ]);
  const sql = migrationSqls.join('\n');

  const errors = validateMigrationArtifacts({
    schema,
    sql,
    lock,
    seedData: JSON.parse(seedText),
    seedSource,
  });

  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }

  return {
    tables: parseMigrationTables(sql).length,
    columns: [...parseSchemaTableColumns(schema).values()].reduce(
      (sum, columns) => sum + columns.length,
      0,
    ),
    checks: REQUIRED_CHECKS.length,
    activeUniques: REQUIRED_ACTIVE_UNIQUES.length,
    plainUniques: REQUIRED_PLAIN_UNIQUES.length,
    ledgerUniques: REQUIRED_LEDGER_UNIQUES.length,
    orderUniques: REQUIRED_ORDER_UNIQUES.length,
    requestUniques: REQUIRED_REQUEST_UNIQUES.length,
  };
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  verifyCurrentMigration()
    .then(({ tables, columns, checks, activeUniques, plainUniques, ledgerUniques, orderUniques, requestUniques }) => {
      console.log(
        `migration 정적 검증 통과: table ${tables}개, 컬럼 ${columns}개, CHECK ${checks}개, 활성 unique ${activeUniques}개, 일반 unique ${plainUniques}개, 원장 unique ${ledgerUniques}개, 주문 unique ${orderUniques}개, 요청 unique ${requestUniques}개`,
      );
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    });
}
