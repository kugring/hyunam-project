import assert from 'node:assert/strict';
import test from 'node:test';

import { assertSafeTestDatabase, validateAllowlist } from './database-safety.mjs';

const allowlist = {
  hosts: ['localhost', '127.0.0.1', '::1'],
  databaseNames: ['hyunam_test'],
};

test('loopback의 지정된 테스트 DB만 허용한다', () => {
  assert.deepEqual(
    assertSafeTestDatabase({
      nodeEnv: 'test',
      databaseUrl: 'mysql://tester:secret@127.0.0.1:3306/hyunam_test',
      allowlist,
    }),
    { host: '127.0.0.1', databaseName: 'hyunam_test' },
  );
});

test('운영 환경, remote host, 다른 DB 이름을 거부한다', () => {
  const base = { nodeEnv: 'test', allowlist };

  assert.throws(
    () =>
      assertSafeTestDatabase({
        ...base,
        nodeEnv: 'production',
        databaseUrl: 'mysql://tester:secret@localhost/hyunam_test',
      }),
    /NODE_ENV=test/,
  );
  assert.throws(
    () =>
      assertSafeTestDatabase({
        ...base,
        databaseUrl: 'mysql://tester:secret@db.example.com/hyunam_test',
      }),
    /host/,
  );
  assert.throws(
    () =>
      assertSafeTestDatabase({
        ...base,
        databaseUrl: 'mysql://tester:secret@localhost/hyunam',
      }),
    /database/,
  );
});

test('allowlist 자체에 remote host나 일반 DB 이름을 넣을 수 없다', () => {
  assert.throws(
    () => validateAllowlist({ hosts: ['10.0.0.2'], databaseNames: ['hyunam_test'] }),
    /loopback/,
  );
  assert.throws(
    () => validateAllowlist({ hosts: ['localhost'], databaseNames: ['hyunam'] }),
    /테스트 전용 이름/,
  );
});
