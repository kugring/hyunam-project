import { Inject, Injectable } from '@nestjs/common';
import type { Readable } from 'node:stream';

import { FILE_UPLOAD_POLICY, FileUploadPolicy } from './file-upload.policy';
import {
  STORAGE_ADAPTER,
  type StorageAdapter,
  type StoredBlob,
} from './storage-adapter';

export interface StoreFileInput {
  body: Readable;
  mimeType: string;
  declaredSizeBytes?: number;
  expectedChecksumSha256?: string;
}

export interface StoredFile extends StoredBlob {
  mimeType: string;
}

@Injectable()
export class FileStorageService {
  constructor(
    @Inject(STORAGE_ADAPTER) private readonly storageAdapter: StorageAdapter,
    @Inject(FILE_UPLOAD_POLICY) private readonly uploadPolicy: FileUploadPolicy,
  ) {}

  async store(input: StoreFileInput): Promise<StoredFile> {
    const mimeType = this.uploadPolicy.validate(input.mimeType, input.declaredSizeBytes);
    const stored = await this.storageAdapter.put({
      body: input.body,
      maxBytes: this.uploadPolicy.maxBytes,
      expectedChecksumSha256: input.expectedChecksumSha256,
    });
    return { ...stored, mimeType };
  }

  openReadStream(storageKey: string): Promise<Readable> {
    return this.storageAdapter.openReadStream(storageKey);
  }

  exists(storageKey: string): Promise<boolean> {
    return this.storageAdapter.exists(storageKey);
  }
}
