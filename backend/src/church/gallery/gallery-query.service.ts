import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

import { formatDateOnly as formatDate } from '../content/bulletin-query.service';

export interface GallerySummaryView {
  id: string;
  title: string;
  description: string | null;
  /* 행사 기간. 하루짜리면 시작만 있고, 언제 찍었는지 모르면 둘 다 null이다. */
  event_start_date: string | null;
  event_end_date: string | null;
  /* 사진 수는 `_count`로 함께 낸다 — 갤러리마다 따로 세면 N+1이다. */
  photo_count: number;
  cover_photo_id: string | null;
  created_by_user_id: string;
}

export interface GalleryPhotoView {
  id: string;
  file_id: string;
  caption: string | null;
  sort_order: number;
}

export interface GalleryDetailView extends GallerySummaryView {
  photos: GalleryPhotoView[];
}

@Injectable()
export class GalleryQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listGalleries(input: {
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<GallerySummaryView>> {
    const limit = normalizeLimit(input.limit);
    const where: Prisma.GalleryWhereInput = {
      deleted_at: null,
      ...(input.cursor !== undefined && input.cursor !== ''
        ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
        : {}),
    };

    const rows = await this.prisma.gallery.findMany({
      where,
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: {
        id: true,
        title: true,
        description: true,
        event_start_date: true,
        event_end_date: true,
        cover_photo_id: true,
        created_by_user_id: true,
        // 보관한 사진은 세지 않는다. 목록에 보이는 수와 들어가서 보는 수가 달라진다.
        _count: { select: { photos: { where: { deleted_at: null } } } },
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        description: row.description,
        event_start_date: formatDateOnly(row.event_start_date),
        event_end_date: formatDateOnly(row.event_end_date),
        photo_count: row._count.photos,
        cover_photo_id: row.cover_photo_id === null ? null : row.cover_photo_id.toString(),
        created_by_user_id: row.created_by_user_id.toString(),
      })),
      limit,
      (item) => [item.id],
    );
  }

  async getGallery(galleryId: bigint): Promise<GalleryDetailView> {
    const gallery = await this.prisma.gallery.findFirst({
      where: { id: galleryId, deleted_at: null },
      select: {
        id: true,
        title: true,
        description: true,
        event_start_date: true,
        event_end_date: true,
        cover_photo_id: true,
        created_by_user_id: true,
        // 보관한 사진은 세지 않는다. 목록에 보이는 수와 들어가서 보는 수가 달라진다.
        _count: { select: { photos: { where: { deleted_at: null } } } },
      },
    });
    if (gallery === null) throw new NotFoundException('갤러리를 찾을 수 없습니다.');

    const photos = await this.prisma.photo.findMany({
      where: { gallery_id: galleryId, deleted_at: null },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        file_id: true,
        caption: true,
        sort_order: true,
      },
    });

    return {
      id: gallery.id.toString(),
      title: gallery.title,
      description: gallery.description,
      event_start_date: formatDateOnly(gallery.event_start_date),
      event_end_date: formatDateOnly(gallery.event_end_date),
      // 상세는 사진을 다 받으므로 목록과 같은 수가 나온다.
      photo_count: photos.length,
      cover_photo_id:
        gallery.cover_photo_id === null ? null : gallery.cover_photo_id.toString(),
      created_by_user_id: gallery.created_by_user_id.toString(),
      photos: photos.map((photo) => ({
        id: photo.id.toString(),
        file_id: photo.file_id.toString(),
        caption: photo.caption,
        sort_order: photo.sort_order,
      })),
    };
  }
}

/** `Gallery`의 행사일은 비어 있을 수 있다. 날짜 포맷은 주보 쪽 것을 그대로 쓴다. */
function formatDateOnly(value: Date | null): string | null {
  return value === null ? null : formatDate(value);
}
