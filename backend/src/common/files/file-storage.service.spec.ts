import { Readable } from 'node:stream';

import { FileStorageService } from './file-storage.service';
import { FileUploadPolicy } from './file-upload.policy';
import type { StorageAdapter } from './storage-adapter';

describe('FileStorageService', () => {
  it('정규화 MIME과 정책 maxBytes를 adapter put 계약에 연결한다', async () => {
    const put = jest.fn().mockResolvedValue({
      storageKey: `aa/${'a'.repeat(32)}`,
      sizeBytes: 4n,
      checksumSha256: 'b'.repeat(64),
    });
    const adapter = {
      put,
      openReadStream: jest.fn(),
      exists: jest.fn(),
    } as unknown as StorageAdapter;
    const policy = new FileUploadPolicy(1024, new Set(['application/pdf']));
    const service = new FileStorageService(adapter, policy);
    const body = Readable.from(['body']);

    await expect(
      service.store({
        body,
        mimeType: 'Application/PDF',
        declaredSizeBytes: 4,
        expectedChecksumSha256: 'b'.repeat(64),
      }),
    ).resolves.toMatchObject({ mimeType: 'application/pdf', sizeBytes: 4n });
    expect(put).toHaveBeenCalledWith({
      body,
      maxBytes: 1024,
      expectedChecksumSha256: 'b'.repeat(64),
    });
  });

  it('openReadStream과 exists를 adapter에 그대로 위임한다', async () => {
    const stream = Readable.from(['body']);
    const adapter = {
      put: jest.fn(),
      openReadStream: jest.fn().mockResolvedValue(stream),
      exists: jest.fn().mockResolvedValue(true),
    } as unknown as StorageAdapter;
    const service = new FileStorageService(
      adapter,
      new FileUploadPolicy(1024, new Set(['application/pdf'])),
    );
    const key = `aa/${'a'.repeat(32)}`;

    await expect(service.openReadStream(key)).resolves.toBe(stream);
    await expect(service.exists(key)).resolves.toBe(true);
    expect(adapter.openReadStream).toHaveBeenCalledWith(key);
    expect(adapter.exists).toHaveBeenCalledWith(key);
  });
});
