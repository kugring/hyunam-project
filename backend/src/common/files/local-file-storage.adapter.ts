import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { link, mkdir, realpath, rm, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import {
  FileStorageConfigurationError,
  StorageChecksumInvalidError,
  StorageChecksumMismatchError,
  StorageKeyInvalidError,
  StorageObjectNotFoundError,
  StoragePathEscapeError,
  StorageSizeLimitExceededError,
} from './storage.errors';
import type { StorageAdapter, StoragePutInput, StoredBlob } from './storage-adapter';

const STORAGE_KEY_PATTERN = /^[a-f0-9]{2}\/[a-f0-9]{32}$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;

export interface LocalFileStorageOptions {
  rootDirectory: string;
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  );
}

export class LocalFileStorageAdapter implements StorageAdapter {
  private readonly rootDirectory: string;

  constructor(options: LocalFileStorageOptions) {
    if (options.rootDirectory.trim() === '') {
      throw new FileStorageConfigurationError('FILE_STORAGE_LOCAL_ROOT가 비어 있습니다.');
    }
    this.rootDirectory = resolve(options.rootDirectory);
  }

  async put(input: StoragePutInput): Promise<StoredBlob> {
    this.assertMaxBytes(input.maxBytes);
    this.assertExpectedChecksum(input.expectedChecksumSha256);

    await mkdir(this.rootDirectory, { recursive: true });
    const rootRealPath = await realpath(this.rootDirectory);
    const storageKey = this.createStorageKey();
    const logicalPath = this.resolveStorageKey(storageKey);
    const logicalShardPath = resolve(logicalPath, '..');
    await mkdir(logicalShardPath, { recursive: true });
    const shardRealPath = await realpath(logicalShardPath);
    this.assertWithinRoot(rootRealPath, shardRealPath);

    const fileName = storageKey.slice(3);
    const finalPath = resolve(shardRealPath, fileName);
    this.assertWithinRoot(rootRealPath, finalPath);
    const temporaryPath = resolve(
      shardRealPath,
      `.${fileName}.${randomBytes(8).toString('hex')}.part`,
    );
    this.assertWithinRoot(rootRealPath, temporaryPath);

    const hash = createHash('sha256');
    let sizeBytes = 0;
    const meter = new Transform({
      transform: (chunk: Buffer | string, encoding, callback) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding);
        sizeBytes += buffer.byteLength;
        if (sizeBytes > input.maxBytes) {
          callback(new StorageSizeLimitExceededError(input.maxBytes));
          return;
        }
        hash.update(buffer);
        callback(null, buffer);
      },
    });

    let finalLinked = false;
    try {
      await pipeline(input.body, meter, createWriteStream(temporaryPath, { flags: 'wx' }));
      const checksumSha256 = hash.digest('hex');
      if (
        input.expectedChecksumSha256 !== undefined &&
        checksumSha256 !== input.expectedChecksumSha256
      ) {
        throw new StorageChecksumMismatchError();
      }
      await link(temporaryPath, finalPath);
      finalLinked = true;
      await rm(temporaryPath);
      return { storageKey, sizeBytes: BigInt(sizeBytes), checksumSha256 };
    } catch (error) {
      await rm(temporaryPath, { force: true });
      if (finalLinked) await rm(finalPath, { force: true });
      throw error;
    }
  }

  async openReadStream(storageKey: string): Promise<Readable> {
    const filePath = await this.resolveExistingBlob(storageKey);
    return createReadStream(filePath);
  }

  async exists(storageKey: string): Promise<boolean> {
    try {
      await this.resolveExistingBlob(storageKey);
      return true;
    } catch (error) {
      if (error instanceof StorageObjectNotFoundError) return false;
      throw error;
    }
  }

  private createStorageKey(): string {
    const opaqueId = randomBytes(16).toString('hex');
    return `${opaqueId.slice(0, 2)}/${opaqueId}`;
  }

  private resolveStorageKey(storageKey: string): string {
    if (!STORAGE_KEY_PATTERN.test(storageKey)) {
      throw new StorageKeyInvalidError();
    }
    const candidate = resolve(this.rootDirectory, storageKey);
    this.assertWithinRoot(this.rootDirectory, candidate);
    return candidate;
  }

  private async resolveExistingBlob(storageKey: string): Promise<string> {
    const candidate = this.resolveStorageKey(storageKey);
    try {
      const rootRealPath = await realpath(this.rootDirectory);
      const fileRealPath = await realpath(candidate);
      this.assertWithinRoot(rootRealPath, fileRealPath);
      const fileStat = await stat(fileRealPath);
      if (!fileStat.isFile()) throw new StorageObjectNotFoundError();
      return fileRealPath;
    } catch (error) {
      if (isMissingFileError(error)) throw new StorageObjectNotFoundError();
      throw error;
    }
  }

  private assertWithinRoot(root: string, candidate: string): void {
    const pathFromRoot = relative(root, candidate);
    if (
      pathFromRoot === '' ||
      pathFromRoot === '..' ||
      pathFromRoot.startsWith(`..${sep}`) ||
      isAbsolute(pathFromRoot)
    ) {
      throw new StoragePathEscapeError();
    }
  }

  private assertMaxBytes(maxBytes: number): void {
    if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
      throw new FileStorageConfigurationError('FILE_MAX_BYTES는 양의 안전한 정수여야 합니다.');
    }
  }

  private assertExpectedChecksum(checksum: string | undefined): void {
    if (checksum !== undefined && !SHA256_PATTERN.test(checksum)) {
      throw new StorageChecksumInvalidError();
    }
  }
}
