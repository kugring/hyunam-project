import type { Readable } from 'node:stream';

export const STORAGE_ADAPTER = Symbol('STORAGE_ADAPTER');

export interface StoragePutInput {
  body: Readable;
  maxBytes: number;
  expectedChecksumSha256?: string;
}

export interface StoredBlob {
  storageKey: string;
  sizeBytes: bigint;
  checksumSha256: string;
}

export interface StorageAdapter {
  put(input: StoragePutInput): Promise<StoredBlob>;
  openReadStream(storageKey: string): Promise<Readable>;
  exists(storageKey: string): Promise<boolean>;
}
