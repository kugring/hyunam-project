import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { findForbiddenIdentifiers } from './verify-forbidden.mjs';

test('현재 세대 소스의 폐기 식별자를 찾는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'hyunam-forbidden-'));
  const sourceRoot = join(root, 'src');

  try {
    mkdirSync(sourceRoot);
    writeFileSync(join(sourceRoot, 'safe.ts'), 'const deletedAt = null;\n');
    assert.deepEqual(findForbiddenIdentifiers([sourceRoot], root), []);

    writeFileSync(join(sourceRoot, 'unsafe.ts'), 'const status = "APPROVED";\n');
    const findings = findForbiddenIdentifiers([sourceRoot], root);
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0], {
      file: 'src/unsafe.ts',
      line: 1,
      identifier: 'APPROVED',
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('검사 대상으로 전달하지 않은 legacy 경로는 읽지 않는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'hyunam-forbidden-scope-'));
  const sourceRoot = join(root, 'src');
  const legacyRoot = join(root, 'src-legacy');

  try {
    mkdirSync(sourceRoot);
    mkdirSync(legacyRoot);
    writeFileSync(join(sourceRoot, 'safe.ts'), 'export const state = "WAITING";\n');
    writeFileSync(join(legacyRoot, 'old.ts'), 'export const state = "PENDING";\n');
    assert.deepEqual(findForbiddenIdentifiers([sourceRoot], root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Prisma User 모델의 폐기 필드를 찾는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'hyunam-forbidden-prisma-'));
  const schema = join(root, 'schema.prisma');

  try {
    writeFileSync(
      schema,
      'model User {\n  id BigInt @id\n  position String\n}\nmodel Team {\n  id BigInt @id\n}\n',
    );
    const findings = findForbiddenIdentifiers([schema], root);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].identifier, 'User.position');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
