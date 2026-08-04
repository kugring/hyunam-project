import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
  MEDIA_ARCHIVE_LEVEL,
  MEDIA_RESTORE_LEVEL,
  normalizeOptionalText,
  requireActiveFile,
  requireAuthorityLevel,
  requireMediaAuthority,
  validateContentId,
  validateNow,
} from '../content';
import { requireGallery, requireGalleryWriteAuthority } from './gallery.service';

const MAX_CAPTION_LENGTH = 500;
const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;

export interface AddPhotoInput {
  actorUserId: bigint;
  galleryId: bigint;
  fileId: bigint;
  sortOrder: number;
  caption?: string | null;
}

export interface UpdatePhotoInput {
  actorUserId: bigint;
  photoId: bigint;
  fileId?: bigint;
  sortOrder?: number;
  caption?: string | null;
}

export interface PhotoIdentityInput {
  actorUserId: bigint;
  photoId: bigint;
}

export interface PhotoRecord {
  id: bigint;
  galleryId: bigint;
  fileId: bigint;
  caption: string | null;
  sortOrder: number;
  deletedAt: Date | null;
}

interface StoredPhoto {
  id: bigint;
  gallery_id: bigint;
  file_id: bigint;
  caption: string | null;
  sort_order: number;
  deleted_at: Date | null;
}

const PHOTO_SELECTION = {
  id: true,
  gallery_id: true,
  file_id: true,
  caption: true,
  sort_order: true,
  deleted_at: true,
} as const;

/** 갤러리 사진 lifecycle. 권한은 사진이 속한 갤러리의 작성자를 기준으로 판정한다. */
@Injectable()
export class GalleryPhotoService {
  constructor(private readonly prisma: PrismaService) {}

  async add(input: AddPhotoInput): Promise<PhotoRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.galleryId, 'galleryId');
    validateContentId(input.fileId, 'fileId');
    const sortOrder = this.normalizeSortOrder(input.sortOrder);
    const caption = normalizeOptionalText(input.caption ?? null, 'caption', MAX_CAPTION_LENGTH);

    return this.prisma.$transaction(async (transaction) => {
      // 보관된 갤러리에는 사진을 추가할 수 없다.
      const gallery = await requireGallery(transaction, input.galleryId, true);
      await requireGalleryWriteAuthority(transaction, input.actorUserId, gallery);
      await requireActiveFile(transaction, input.fileId);
      const created = await transaction.photo.create({
        data: {
          gallery_id: gallery.id,
          file_id: input.fileId,
          caption,
          sort_order: sortOrder,
        },
        select: PHOTO_SELECTION,
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdatePhotoInput): Promise<PhotoRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.photoId, 'photoId');
    if (input.fileId !== undefined) validateContentId(input.fileId, 'fileId');
    const sortOrder =
      input.sortOrder === undefined ? undefined : this.normalizeSortOrder(input.sortOrder);
    const caption =
      input.caption === undefined
        ? undefined
        : normalizeOptionalText(input.caption, 'caption', MAX_CAPTION_LENGTH);
    if (sortOrder === undefined && caption === undefined && input.fileId === undefined) {
      throw new ChurchContentInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const photo = await this.requirePhoto(transaction, input.photoId, true);
      const gallery = await requireGallery(transaction, photo.gallery_id, true);
      await requireGalleryWriteAuthority(transaction, input.actorUserId, gallery);
      if (input.fileId !== undefined) await requireActiveFile(transaction, input.fileId);
      const updated = await transaction.photo.update({
        where: { id: photo.id },
        data: {
          ...(caption === undefined ? {} : { caption }),
          ...(sortOrder === undefined ? {} : { sort_order: sortOrder }),
          ...(input.fileId === undefined ? {} : { file_id: input.fileId }),
        },
        select: PHOTO_SELECTION,
      });
      return this.toRecord(updated);
    });
  }

  async archive(input: PhotoIdentityInput, now = new Date()): Promise<PhotoRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.photoId, 'photoId');
    validateNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const photo = await this.requirePhoto(transaction, input.photoId, true);
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_ARCHIVE_LEVEL,
        'MEDIA_ARCHIVE',
      );
      const archived = await transaction.photo.updateMany({
        where: { id: photo.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new ChurchContentConflictError('사진이 이미 보관됐습니다.');
      }
      // 보관된 사진이 커버로 남지 않도록 같은 트랜잭션에서 정리한다.
      await transaction.gallery.updateMany({
        where: { id: photo.gallery_id, cover_photo_id: photo.id },
        data: { cover_photo_id: null },
      });
      return { ...this.toRecord(photo), deletedAt: now };
    });
  }

  async restore(input: PhotoIdentityInput): Promise<PhotoRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.photoId, 'photoId');

    return this.prisma.$transaction(async (transaction) => {
      const photo = await this.requirePhoto(transaction, input.photoId, false);
      await requireAuthorityLevel(transaction, input.actorUserId, MEDIA_RESTORE_LEVEL);
      const restored = await transaction.photo.updateMany({
        where: { id: photo.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new ChurchContentConflictError('사진이 이미 활성입니다.');
      }
      // 복원은 커버를 되돌리지 않는다. 커버 지정은 명시적 작업이다.
      return { ...this.toRecord(photo), deletedAt: null };
    });
  }

  private async requirePhoto(
    transaction: Prisma.TransactionClient,
    photoId: bigint,
    active: boolean,
  ): Promise<StoredPhoto> {
    const photo = await transaction.photo.findFirst({
      where: { id: photoId, deleted_at: active ? null : { not: null } },
      select: PHOTO_SELECTION,
    });
    if (photo === null) {
      throw new ChurchContentNotFoundError(
        active ? '활성 사진을 찾을 수 없습니다.' : '보관된 사진을 찾을 수 없습니다.',
      );
    }
    return photo;
  }

  private normalizeSortOrder(sortOrder: number): number {
    if (!Number.isInteger(sortOrder) || sortOrder < INT32_MIN || sortOrder > INT32_MAX) {
      throw new ChurchContentInputError('sortOrder는 INT32 범위 정수여야 합니다.');
    }
    return sortOrder;
  }

  private toRecord(photo: StoredPhoto): PhotoRecord {
    return {
      id: photo.id,
      galleryId: photo.gallery_id,
      fileId: photo.file_id,
      caption: photo.caption,
      sortOrder: photo.sort_order,
      deletedAt: photo.deleted_at,
    };
  }
}
