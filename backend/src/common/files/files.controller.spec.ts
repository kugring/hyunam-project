import type { AuthPrincipal } from '@/identity/auth';

import type { FileObjectService } from './file-object.service';
import type { FileStorageService } from './file-storage.service';
import { FilesController } from './files.controller';

describe('FilesController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    files?: Partial<FileObjectService>;
    storage?: Partial<FileStorageService>;
  } = {}) {
    return new FilesController(
      {
        upload: jest.fn().mockResolvedValue({ id: '7' }),
        getMetadata: jest.fn().mockResolvedValue({ id: '7' }),
        getActiveBlob: jest.fn().mockResolvedValue({
          id: 7n,
          storageKey: 'k',
          originalName: 'a.png',
          mimeType: 'image/png',
          size: 3n,
        }),
        softDelete: jest.fn().mockResolvedValue(undefined),
        restore: jest.fn().mockResolvedValue({ id: '7' }),
        ...overrides.files,
      } as FileObjectService,
      {
        openReadStream: jest.fn(),
        ...overrides.storage,
      } as FileStorageService,
    );
  }

  it('upload는 file이 없으면 400이다', async () => {
    await expect(controller().upload(principal, undefined, {})).rejects.toThrow(
      'multipart 필드 file이 필요합니다.',
    );
  });

  it('remove는 softDelete를 호출한다', async () => {
    const softDelete = jest.fn().mockResolvedValue(undefined);
    await expect(controller({ files: { softDelete } }).remove(principal, { id: '7' })).resolves.toEqual(
      { deleted: true },
    );
    expect(softDelete).toHaveBeenCalledWith(11n, 7n);
  });
});
