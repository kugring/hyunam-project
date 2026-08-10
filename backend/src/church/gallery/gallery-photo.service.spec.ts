import type { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from '../content';
import { GalleryPhotoService } from './gallery-photo.service';

const ACTOR_ID = 7n;
const OTHER_ID = 8n;
const GALLERY_ID = 91n;
const PHOTO_ID = 101n;
const FILE_ID = 51n;
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedGallery(overrides: Record<string, unknown> = {}) {
  return {
    id: GALLERY_ID,
    title: '2026 여름 수련회',
    description: null,
    event_start_date: null,
    event_end_date: null,
    _count: { photos: 0 },
    cover_photo_id: null,
    created_by_user_id: ACTOR_ID,
    deleted_at: null,
    ...overrides,
  };
}

function storedPhoto(overrides: Record<string, unknown> = {}) {
  return {
    id: PHOTO_ID,
    gallery_id: GALLERY_ID,
    file_id: FILE_ID,
    caption: null,
    sort_order: 10,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness(authorityLevel = 100) {
  return {
    user: {
      findFirst: jest.fn().mockResolvedValue({
        churchPosition: { authority_level: authorityLevel, deleted_at: null },
      }),
    },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(null) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: FILE_ID }) },
    gallery: {
      findFirst: jest.fn().mockResolvedValue(storedGallery()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    photo: {
      findFirst: jest.fn().mockResolvedValue(storedPhoto()),
      create: jest.fn().mockResolvedValue(storedPhoto()),
      update: jest.fn().mockResolvedValue(storedPhoto()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): GalleryPhotoService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new GalleryPhotoService(prisma);
}

describe('GalleryPhotoService.add', () => {
  it('활성 갤러리에 사진을 추가한다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).add({
      actorUserId: ACTOR_ID,
      galleryId: GALLERY_ID,
      fileId: FILE_ID,
      sortOrder: 10,
      caption: '  단체 사진  ',
    });

    expect(transaction.photo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          gallery_id: GALLERY_ID,
          file_id: FILE_ID,
          caption: '단체 사진',
          sort_order: 10,
        },
      }),
    );
  });

  it('보관된 갤러리에는 추가할 수 없다', async () => {
    const transaction = transactionHarness(80);
    transaction.gallery.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        fileId: FILE_ID,
        sortOrder: 0,
      }),
    ).rejects.toThrow(ChurchContentNotFoundError);
    expect(transaction.photo.create).not.toHaveBeenCalled();
  });

  it('삭제된 FileObject는 연결하지 못한다', async () => {
    const transaction = transactionHarness(80);
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        fileId: FILE_ID,
        sortOrder: 0,
      }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('타인 갤러리에 추가하려면 레벨 90이 필요하다', async () => {
    const transaction = transactionHarness(80);
    transaction.gallery.findFirst.mockResolvedValue(
      storedGallery({ created_by_user_id: OTHER_ID }),
    );

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        fileId: FILE_ID,
        sortOrder: 0,
      }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('sortOrder와 caption을 검증한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        fileId: FILE_ID,
        sortOrder: 1.5,
      }),
    ).rejects.toThrow(ChurchContentInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        fileId: FILE_ID,
        sortOrder: 2_147_483_648,
      }),
    ).rejects.toThrow(ChurchContentInputError);
    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        fileId: FILE_ID,
        sortOrder: 0,
        caption: '가'.repeat(501),
      }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('음수 sortOrder는 허용한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).add({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        fileId: FILE_ID,
        sortOrder: -5,
      }),
    ).resolves.toBeDefined();
  });
});

describe('GalleryPhotoService.update', () => {
  it('캡션을 null로 지울 수 있다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      photoId: PHOTO_ID,
      caption: null,
    });

    expect(transaction.photo.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { caption: null } }),
    );
  });

  it('파일을 바꿀 때 활성 FileObject를 요구한다', async () => {
    const transaction = transactionHarness(80);
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, photoId: PHOTO_ID, fileId: 52n }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, photoId: PHOTO_ID }),
    ).rejects.toThrow(ChurchContentInputError);
  });

  it('사진이 속한 갤러리가 보관됐으면 수정할 수 없다', async () => {
    const transaction = transactionHarness(80);
    transaction.gallery.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, photoId: PHOTO_ID, sortOrder: 3 }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });
});

describe('GalleryPhotoService.archive', () => {
  it('레벨 90 이상이 보관하고 커버였다면 함께 비운다', async () => {
    const transaction = transactionHarness(90);

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, photoId: PHOTO_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.gallery.updateMany).toHaveBeenCalledWith({
      where: { id: GALLERY_ID, cover_photo_id: PHOTO_ID },
      data: { cover_photo_id: null },
    });
  });

  it('보관은 FileObject를 건드리지 않는다', async () => {
    const transaction = transactionHarness(90);

    await service(transaction).archive({ actorUserId: ACTOR_ID, photoId: PHOTO_ID }, NOW);

    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('레벨 80은 보관하지 못한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, photoId: PHOTO_ID }, NOW),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.gallery.updateMany).not.toHaveBeenCalled();
  });

  it('경쟁 보관은 충돌로 처리하고 커버를 건드리지 않는다', async () => {
    const transaction = transactionHarness(90);
    transaction.photo.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, photoId: PHOTO_ID }, NOW),
    ).rejects.toThrow(ChurchContentConflictError);
    expect(transaction.gallery.updateMany).not.toHaveBeenCalled();
  });
});

describe('GalleryPhotoService.restore', () => {
  it('레벨 100만 복원하고 커버는 되돌리지 않는다', async () => {
    const transaction = transactionHarness(100);
    transaction.photo.findFirst.mockResolvedValue(storedPhoto({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      photoId: PHOTO_ID,
    });

    expect(restored.deletedAt).toBeNull();
    expect(transaction.gallery.updateMany).not.toHaveBeenCalled();
  });

  it('레벨 90은 복원하지 못한다', async () => {
    const transaction = transactionHarness(90);
    transaction.photo.findFirst.mockResolvedValue(storedPhoto({ deleted_at: NOW }));

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, photoId: PHOTO_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('보관되지 않은 사진은 복원 대상이 아니다', async () => {
    const transaction = transactionHarness(100);
    transaction.photo.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, photoId: PHOTO_ID }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });
});
