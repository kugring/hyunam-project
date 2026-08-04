import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { collectMarkdownFiles, verifyMarkdownFiles } from './verify-docs.mjs';

test('문서 상대 링크와 code fence를 검증한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'hyunam-docs-'));

  try {
    mkdirSync(join(root, 'docs'));
    writeFileSync(join(root, 'AGENTS.md'), '# Agent\n');
    writeFileSync(join(root, 'CLAUDE.md'), '# Entry\n');
    writeFileSync(join(root, 'docs', 'target.md'), '# Target\n');
    writeFileSync(
      join(root, 'docs', 'source.md'),
      '# Source\n\n[target](./target.md)\n\n```text\nvalue\n```\n',
    );

    const result = verifyMarkdownFiles(collectMarkdownFiles(root));
    assert.equal(result.fileCount, 4);
    assert.equal(result.relativeLinkCount, 1);
    assert.deepEqual(result.issues, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('깨진 링크와 닫히지 않은 fence를 함께 보고한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'hyunam-docs-bad-'));
  const file = join(root, 'bad.md');

  try {
    writeFileSync(file, '[missing](./missing.md)\n\n```text\n');
    const result = verifyMarkdownFiles([file]);
    assert.equal(result.issues.length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
