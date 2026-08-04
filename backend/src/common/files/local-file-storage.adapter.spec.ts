import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { LocalFileStorageAdapter } from './local-file-storage.adapter';
import {
  StorageChecksumInvalidError,
  StorageChecksumMismatchError,
  StorageKeyInvalidError,
  StorageObjectNotFoundError,
  StoragePathEscapeError,
  StorageSizeLimitExceededError,
} from './storage.errors';

async function readAll(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function hasPartFile(root: string): Promise<boolean> {
  const entries = await readdir(root, { recursive: true });
  return entries.some((entry) => entry.toString().endsWith('.part'));
}

describe('LocalFileStorageAdapter', () => {
  let root: string;
  let adapter: LocalFileStorageAdapter;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'hyunam-storage-'));
    adapter = new LocalFileStorageAdapter({ rootDirectory: root });
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('stream을 불투명 key에 저장하고 크기·SHA-256·read stream을 반환한다', async () => {
    const content = Buffer.from('현암교회 파일 저장');
    const result = await adapter.put({ body: Readable.from([content]), maxBytes: 1024 });

    expect(result.storageKey).toMatch(/^[a-f0-9]{2}\/[a-f0-9]{32}$/);
    expect(result.storageKey).not.toContain('현암교회');
    expect(result.sizeBytes).toBe(BigInt(content.byteLength));
    expect(result.checksumSha256).toBe(createHash('sha256').update(content).digest('hex'));
    await expect(adapter.exists(result.storageKey)).resolves.toBe(true);
    await expect(readAll(await adapter.openReadStream(result.storageKey))).resolves.toEqual(content);
  });

  it('크기 제한 초과 시 임시 파일과 최종 blob을 남기지 않는다', async () => {
    await expect(
      adapter.put({ body: Readable.from([Buffer.alloc(9)]), maxBytes: 8 }),
    ).rejects.toBeInstanceOf(StorageSizeLimitExceededError);
    await expect(hasPartFile(root)).resolves.toBe(false);
  });

  it('checksum 불일치와 잘못된 checksum 형식을 구분하고 blob을 남기지 않는다', async () => {
    await expect(
      adapter.put({
        body: Readable.from(['body']),
        maxBytes: 32,
        expectedChecksumSha256: '0'.repeat(64),
      }),
    ).rejects.toBeInstanceOf(StorageChecksumMismatchError);
    await expect(hasPartFile(root)).resolves.toBe(false);

    await expect(
      adapter.put({
        body: Readable.from(['body']),
        maxBytes: 32,
        expectedChecksumSha256: 'A'.repeat(64),
      }),
    ).rejects.toBeInstanceOf(StorageChecksumInvalidError);
  });

  it('입력 stream 오류를 숨기지 않고 임시 파일을 정리한다', async () => {
    const error = new Error('STREAM_BROKEN');
    const body = Readable.from(
      (async function* () {
        yield Buffer.from('partial');
        throw error;
      })(),
    );

    await expect(adapter.put({ body, maxBytes: 1024 })).rejects.toBe(error);
    await expect(hasPartFile(root)).resolves.toBe(false);
  });

  it.each(['../secret', '/absolute', 'aa\\' + 'a'.repeat(32), 'aa/not-hex'])(
    '잘못된 storage key %p를 거부한다',
    async (storageKey) => {
      await expect(adapter.openReadStream(storageKey)).rejects.toBeInstanceOf(
        StorageKeyInvalidError,
      );
    },
  );

  it('형식은 유효하지만 존재하지 않는 blob은 exists=false와 not-found로 처리한다', async () => {
    const storageKey = `aa/${'a'.repeat(32)}`;
    await expect(adapter.exists(storageKey)).resolves.toBe(false);
    await expect(adapter.openReadStream(storageKey)).rejects.toBeInstanceOf(
      StorageObjectNotFoundError,
    );
  });

  it('storage root 아래 symlink가 외부 디렉터리를 가리키면 읽기를 거부한다', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'hyunam-storage-outside-'));
    const storageKey = `aa/${'a'.repeat(32)}`;
    try {
      await writeFile(join(outside, 'a'.repeat(32)), 'secret');
      await mkdir(root, { recursive: true });
      await symlink(outside, join(root, 'aa'), process.platform === 'win32' ? 'junction' : 'dir');

      await expect(adapter.openReadStream(storageKey)).rejects.toBeInstanceOf(
        StoragePathEscapeError,
      );
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });
});
