import type { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from '../content';
import { GalleryInvariantError } from './gallery.errors';
import { GalleryService } from './gallery.service';

const ACTOR_ID = 7n;
const OTHER_ID = 8n;
const GALLERY_ID = 91n;
const PHOTO_ID = 101n;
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

function transactionHarness(authorityLevel = 100) {
  return {
    user: {
      findFirst: jest.fn().mockResolvedValue({
        churchPosition: { authority_level: authorityLevel, deleted_at: null },
      }),
    },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(null) },
    photo: {
      findFirst: jest.fn().mockResolvedValue({ id: PHOTO_ID }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    gallery: {
      findFirst: jest.fn().mockResolvedValue(storedGallery()),
      create: jest.fn().mockResolvedValue(storedGallery()),
      update: jest.fn().mockResolvedValue(storedGallery({ cover_photo_id: PHOTO_ID })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): GalleryService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new GalleryService(prisma);
}

describe('GalleryService.create와 update', () => {
  it('레벨 80 이상이면 갤러리를 만든다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).create({
      actorUserId: ACTOR_ID,
      title: '  2026 여름 수련회  ',
      description: '  사진 모음  ',
    });

    expect(transaction.gallery.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          event_start_date: null,
          event_end_date: null,
          title: '2026 여름 수련회',
          description: '사진 모음',
          created_by_user_id: ACTOR_ID,
        },
      }),
    );
  });

  it('레벨도 위임도 없으면 만들지 못한다', async () => {
    const transaction = transactionHarness(50);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '갤러리' }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('타인 갤러리 수정은 레벨 90이 필요하다', async () => {
    const transaction = transactionHarness(80);
    transaction.gallery.findFirst.mockResolvedValue(
      storedGallery({ created_by_user_id: OTHER_ID }),
    );

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, galleryId: GALLERY_ID, title: 'x' }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness(90);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, galleryId: GALLERY_ID }),
    ).rejects.toThrow(ChurchContentInputError);
  });
});

describe('GalleryService.setCoverPhoto', () => {
  it('같은 갤러리의 활성 사진만 커버로 지정한다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).setCoverPhoto({
      actorUserId: ACTOR_ID,
      galleryId: GALLERY_ID,
      photoId: PHOTO_ID,
    });

    expect(transaction.photo.findFirst).toHaveBeenCalledWith({
      where: { id: PHOTO_ID, gallery_id: GALLERY_ID, deleted_at: null },
      select: { id: true },
    });
    expect(transaction.gallery.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { cover_photo_id: PHOTO_ID } }),
    );
  });

  it('다른 갤러리 사진이나 보관된 사진은 커버가 될 수 없다', async () => {
    const transaction = transactionHarness(80);
    transaction.photo.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).setCoverPhoto({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        photoId: PHOTO_ID,
      }),
    ).rejects.toThrow(GalleryInvariantError);
    expect(transaction.gallery.update).not.toHaveBeenCalled();
  });

  it('null이면 사진을 조회하지 않고 커버를 비운다', async () => {
    const transaction = transactionHarness(80);

    await service(transaction).setCoverPhoto({
      actorUserId: ACTOR_ID,
      galleryId: GALLERY_ID,
      photoId: null,
    });

    expect(transaction.photo.findFirst).not.toHaveBeenCalled();
    expect(transaction.gallery.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { cover_photo_id: null } }),
    );
  });

  it('보관된 갤러리에는 커버를 지정할 수 없다', async () => {
    const transaction = transactionHarness(80);
    transaction.gallery.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).setCoverPhoto({
        actorUserId: ACTOR_ID,
        galleryId: GALLERY_ID,
        photoId: PHOTO_ID,
      }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });
});

describe('GalleryService.archive와 restore', () => {
  it('레벨 90 이상이 보관하고 사진은 건드리지 않는다', async () => {
    const transaction = transactionHarness(90);

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, galleryId: GALLERY_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.photo.updateMany).not.toHaveBeenCalled();
  });

  it('레벨 80은 보관하지 못한다', async () => {
    const transaction = transactionHarness(80);

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, galleryId: GALLERY_ID }, NOW),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('경쟁 보관은 충돌로 처리한다', async () => {
    const transaction = transactionHarness(90);
    transaction.gallery.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, galleryId: GALLERY_ID }, NOW),
    ).rejects.toThrow(ChurchContentConflictError);
  });

  it('레벨 100만 복원한다', async () => {
    const transaction = transactionHarness(100);
    transaction.gallery.findFirst.mockResolvedValue(storedGallery({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      galleryId: GALLERY_ID,
    });

    expect(restored.deletedAt).toBeNull();
  });

  it('레벨 90은 MEDIA_ARCHIVE가 있어도 복원하지 못한다', async () => {
    const transaction = transactionHarness(90);
    transaction.gallery.findFirst.mockResolvedValue(storedGallery({ deleted_at: NOW }));
    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, galleryId: GALLERY_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });
});
