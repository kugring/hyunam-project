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
  /* 행사 기간. 수련회처럼 여러 날짜에 걸치는 앨범이 있고 둘 다 비어도 된다. */
  eventStartDate?: Date | null;
  eventEndDate?: Date | null;
}

export interface UpdateGalleryInput {
  actorUserId: bigint;
  galleryId: bigint;
  title?: string;
  description?: string | null;
  eventStartDate?: Date | null;
  eventEndDate?: Date | null;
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
  eventStartDate: Date | null;
  eventEndDate: Date | null;
  /* 쓰기 응답도 실제 사진 수를 말한다. 0으로 두면 수정할 때마다 앨범이 빈 것처럼 보인다. */
  photoCount: number;
  coverPhotoId: bigint | null;
  createdByUserId: bigint;
  deletedAt: Date | null;
}

export interface StoredGallery {
  id: bigint;
  title: string;
  description: string | null;
  event_start_date: Date | null;
  event_end_date: Date | null;
  _count: { photos: number };
  cover_photo_id: bigint | null;
  created_by_user_id: bigint;
  deleted_at: Date | null;
}

export const GALLERY_SELECTION = {
  id: true,
  title: true,
  description: true,
  event_start_date: true,
  event_end_date: true,
  // 보관한 사진은 세지 않는다. 조회 목록과 같은 기준이어야 한다.
  _count: { select: { photos: { where: { deleted_at: null } } } },
  cover_photo_id: true,
  created_by_user_id: true,
  deleted_at: true,
} as const;

export function toGalleryRecord(gallery: StoredGallery): GalleryRecord {
  return {
    id: gallery.id,
    title: gallery.title,
    description: gallery.description,
    eventStartDate: gallery.event_start_date,
    eventEndDate: gallery.event_end_date,
    photoCount: gallery._count.photos,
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

/**
 * 행사 기간 판정. DB CHECK(`chk_galleries_event_period`) 전에 여기서 먼저 거른다 —
 * DB까지 가면 사용자에게 MySQL 오류 문구가 그대로 나간다.
 *
 * 둘 다 비는 건 허용한다. 언제 찍었는지 모르는 옛 사진도 올릴 수 있어야 한다.
 * 하루짜리 행사는 시작만 적는다.
 */
export function resolveGalleryEventPeriod(input: {
  start: Date | null;
  end: Date | null;
}): { start: Date | null; end: Date | null } {
  if (input.end !== null && input.start === null) {
    throw new ChurchContentInputError('행사 종료일만 지정할 수 없습니다. 시작일이 필요합니다.');
  }
  if (input.start !== null && input.end !== null && input.end < input.start) {
    throw new ChurchContentInputError('행사 종료일이 시작일보다 앞설 수 없습니다.');
  }
  return { start: input.start, end: input.end };
}

/** 갤러리 lifecycle과 커버 사진 지정. 사진 자체는 GalleryPhotoService가 맡는다. */
@Injectable()
export class GalleryService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateGalleryInput): Promise<GalleryRecord> {
    validateContentId(input.actorUserId, 'actorUserId');
    const title = normalizeTitle(input.title);
    const description = normalizeOptionalText(input.description ?? null, 'description');
    const period = resolveGalleryEventPeriod({
      start: input.eventStartDate ?? null,
      end: input.eventEndDate ?? null,
    });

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
          event_start_date: period.start,
          event_end_date: period.end,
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
    const periodTouched =
      input.eventStartDate !== undefined || input.eventEndDate !== undefined;
    if (title === undefined && description === undefined && !periodTouched) {
      throw new ChurchContentInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const gallery = await requireGallery(transaction, input.galleryId, true);
      await requireGalleryWriteAuthority(transaction, input.actorUserId, gallery);
      /*
       * 새 값과 기존 값을 합쳐서 판정한다. 끝만 보내는 요청이 있는데(하루짜리를
       * 기간으로 늘리는 경우) 보낸 값만 보면 "시작 없이 끝만"으로 읽혀 통과시킬 수도,
       * 거꾸로 기존 시작을 못 보고 막을 수도 있다.
       */
      const period = periodTouched
        ? resolveGalleryEventPeriod({
            start:
              input.eventStartDate === undefined
                ? gallery.event_start_date
                : input.eventStartDate,
            end: input.eventEndDate === undefined ? gallery.event_end_date : input.eventEndDate,
          })
        : null;
      const updated = await transaction.gallery.update({
        where: { id: gallery.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(description === undefined ? {} : { description }),
          // 두 컬럼이 한 CHECK에 묶여 있어 한 묶음으로 쓴다.
          ...(period === null
            ? {}
            : { event_start_date: period.start, event_end_date: period.end }),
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
