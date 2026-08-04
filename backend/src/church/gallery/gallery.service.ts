import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
  MEDIA_ARCHIVE_LEVEL,
  MEDIA_CREATE_LEVEL,
  MEDIA_EDIT_ANY_LEVEL,
  MEDIA_EDIT_OWN_LEVEL,
  MEDIA_RESTORE_LEVEL,
  normalizeOptionalText,
  normalizeTitle,
  requireAuthorityLevel,
  requireMediaAuthority,
  validateContentId,
  validateNow,
} from '../content';
import { GalleryInvariantError } from './gallery.errors';

export interface CreateGalleryInput {
  actorUserId: bigint;
  title: string;
  description?: string | null;
}

export interface UpdateGalleryInput {
  actorUserId: bigint;
  galleryId: bigint;
  title?: string;
  description?: string | null;
}

export interface SetCoverPhotoInput {
  actorUserId: bigint;
  galleryId: bigint;
  /** null이면 커버를 비운다. */
  photoId: bigint | null;
}

export interface GalleryIdentityInput {
  actorUserId: bigint;
  galleryId: bigint;
}

export interface GalleryRecord {
  id: bigint;
  title: string;
  description: string | null;
  coverPhotoId: bigint | null;
  createdByUserId: bigint;
  deletedAt: Date | null;
}

export interface StoredGallery {
  id: bigint;
  title: string;
  description: string | null;
  cover_photo_id: bigint | null;
  created_by_user_id: bigint;
  deleted_at: Date | null;
}

export const GALLERY_SELECTION = {
  id: true,
  title: true,
  description: true,
  cover_photo_id: true,
  created_by_user_id: true,
  deleted_at: true,
} as const;

export function toGalleryRecord(gallery: StoredGallery): GalleryRecord {
  return {
    id: gallery.id,
    title: gallery.title,
    description: gallery.description,
    coverPhotoId: gallery.cover_photo_id,
    createdByUserId: gallery.created_by_user_id,
    deletedAt: gallery.deleted_at,
  };
}

export async function requireGallery(
  transaction: Prisma.TransactionClient,
  galleryId: bigint,
  active: boolean,
): Promise<StoredGallery> {
  const gallery = await transaction.gallery.findFirst({
    where: { id: galleryId, deleted_at: active ? null : { not: null } },
    select: GALLERY_SELECTION,
  });
  if (gallery === null) {
    throw new ChurchContentNotFoundError(
      active ? '활성 갤러리를 찾을 수 없습니다.' : '보관된 갤러리를 찾을 수 없습니다.',
    );
  }
  return gallery;
}

/**
 * 사진의 소유자는 사진이 속한 갤러리의 작성자다. Photo에는 작성자 컬럼이 없다.
 * 본인 갤러리면 레벨 80, 타인 갤러리면 레벨 90을 요구한다.
 */
export function requireGalleryWriteAuthority(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  gallery: StoredGallery,
): Promise<void> {
  const isOwn = gallery.created_by_user_id === actorUserId;
  return requireMediaAuthority(
    transaction,
    actorUserId,
    isOwn ? MEDIA_EDIT_OWN_LEVEL : MEDIA_EDIT_ANY_LEVEL,
    isOwn ? 'MEDIA_EDIT_OWN' : 'MEDIA_EDIT_ANY',
  );
}

/** 갤러리 lifecycle과 커버 사진 지정. 사진 자체는 GalleryPhotoService가 맡는다. */
@Injectable()
export class GalleryService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateGalleryInput): Promise<GalleryRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    const title = normalizeTitle(input.title);
    const description = normalizeOptionalText(input.description ?? null, 'description');

    return this.prisma.$transaction(async (transaction) => {
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_CREATE_LEVEL,
        'MEDIA_UPLOAD',
      );
      const created = await transaction.gallery.create({
        data: {
          title,
          description,
          created_by_user_id: input.actorUserId,
        },
        select: GALLERY_SELECTION,
      });
      return toGalleryRecord(created);
    });
  }

  async update(input: UpdateGalleryInput): Promise<GalleryRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.galleryId, 'galleryId');
    const title = input.title === undefined ? undefined : normalizeTitle(input.title);
    const description =
      input.description === undefined
        ? undefined
        : normalizeOptionalText(input.description, 'description');
    if (title === undefined && description === undefined) {
      throw new ChurchContentInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const gallery = await requireGallery(transaction, input.galleryId, true);
      await requireGalleryWriteAuthority(transaction, input.actorUserId, gallery);
      const updated = await transaction.gallery.update({
        where: { id: gallery.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(description === undefined ? {} : { description }),
        },
        select: GALLERY_SELECTION,
      });
      return toGalleryRecord(updated);
    });
  }

  async setCoverPhoto(input: SetCoverPhotoInput): Promise<GalleryRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.galleryId, 'galleryId');
    if (input.photoId !== null) validateContentId(input.photoId, 'photoId');

    return this.prisma.$transaction(async (transaction) => {
      const gallery = await requireGallery(transaction, input.galleryId, true);
      await requireGalleryWriteAuthority(transaction, input.actorUserId, gallery);
      if (input.photoId !== null) {
        // 커버는 반드시 같은 갤러리의 활성 사진이어야 한다. DB에는 이 제약이 없다.
        const photo = await transaction.photo.findFirst({
          where: { id: input.photoId, gallery_id: gallery.id, deleted_at: null },
          select: { id: true },
        });
        if (photo === null) {
          throw new GalleryInvariantError(
            '커버 사진은 같은 갤러리의 활성 사진이어야 합니다.',
          );
        }
      }
      const updated = await transaction.gallery.update({
        where: { id: gallery.id },
        data: { cover_photo_id: input.photoId },
        select: GALLERY_SELECTION,
      });
      return toGalleryRecord(updated);
    });
  }

  async archive(input: GalleryIdentityInput, now = new Date()): Promise<GalleryRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.galleryId, 'galleryId');
    validateNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const gallery = await requireGallery(transaction, input.galleryId, true);
      await requireMediaAuthority(
        transaction,
        input.actorUserId,
        MEDIA_ARCHIVE_LEVEL,
        'MEDIA_ARCHIVE',
      );
      // 사진은 건드리지 않는다. 갤러리를 복원하면 개별 보관하지 않은 사진이 그대로 돌아온다.
      const archived = await transaction.gallery.updateMany({
        where: { id: gallery.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new ChurchContentConflictError('갤러리가 이미 보관됐습니다.');
      }
      return { ...toGalleryRecord(gallery), deletedAt: now };
    });
  }

  async restore(input: GalleryIdentityInput): Promise<GalleryRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    validateContentId(input.galleryId, 'galleryId');

    return this.prisma.$transaction(async (transaction) => {
      const gallery = await requireGallery(transaction, input.galleryId, false);
      await requireAuthorityLevel(transaction, input.actorUserId, MEDIA_RESTORE_LEVEL);
      const restored = await transaction.gallery.updateMany({
        where: { id: gallery.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new ChurchContentConflictError('갤러리가 이미 활성입니다.');
      }
      return { ...toGalleryRecord(gallery), deletedAt: null };
    });
  }
}
