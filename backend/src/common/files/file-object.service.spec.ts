import { FileAccessScope } from '@prisma/client';
import { Readable } from 'node:stream';

import type { PrismaService } from '@/common/database';
import type { PositionLevelService } from '@/identity/positions/position-level.service';

import { FileObjectInputError, FileObjectNotFoundError } from './file-object.errors';
import { FileObjectService } from './file-object.service';
import type { FileStorageService } from './file-storage.service';

describe('FileObjectService', () => {
  const storage = {
    store: jest.fn().mockResolvedValue({
      storageKey: 'ab/cd/ef',
      sizeBytes: 12n,
      checksumSha256: 'a'.repeat(64),
      mimeType: 'image/png',
    }),
    openReadStream: jest.fn(),
  } as unknown as FileStorageService;

  const positionLevelService = {
    requireLevel: jest.fn().mockResolvedValue({ authorityLevel: 90 }),
  } as unknown as PositionLevelService;

  function service(prisma: object) {
    return new FileObjectService(prisma as PrismaService, storage, positionLevelService);
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('업로드는 blob 저장 후 FileObject를 만든다', async () => {
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
      fileObject: {
        create: jest.fn().mockResolvedValue({
          id: 7n,
          original_name: 'a.png',
          mime_type: 'image/png',
          size: 12n,
          checksum: 'a'.repeat(64),
          access_scope: FileAccessScope.PUBLIC,
          minimum_authority_level: null,
          uploaded_by_user_id: 11n,
        }),
      },
    };

    const view = await service(prisma).upload({
      actorUserId: 11n,
      body: Readable.from(Buffer.from('hello')),
      originalName: 'a.png',
      mimeType: 'image/png',
      declaredSizeBytes: 5,
    });

    expect(view.id).toBe('7');
    expect(view.size).toBe('12');
    expect(prisma.fileObject.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          storage_key: 'ab/cd/ef',
          access_scope: FileAccessScope.PUBLIC,
        }),
      }),
    );
  });

  it('POSITION_LEVEL에 레벨이 없으면 입력 오류다', async () => {
    const prisma = { user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) } };
    await expect(
      service(prisma).upload({
        actorUserId: 11n,
        body: Readable.from(Buffer.from('x')),
        originalName: 'a.png',
        mimeType: 'image/png',
        accessScope: FileAccessScope.POSITION_LEVEL,
      }),
    ).rejects.toBeInstanceOf(FileObjectInputError);
  });

  it('업로더는 레벨 검사 없이 삭제한다', async () => {
    const prisma = {
      fileObject: {
        findFirst: jest.fn().mockResolvedValue({ id: 7n, uploaded_by_user_id: 11n }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    await service(prisma).softDelete(11n, 7n);
    expect(positionLevelService.requireLevel).not.toHaveBeenCalled();
  });

  it('없는 메타는 NotFound다', async () => {
    const prisma = { fileObject: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(service(prisma).getMetadata(1n)).rejects.toBeInstanceOf(FileObjectNotFoundError);
  });
});
