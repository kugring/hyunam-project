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

export interface GallerySummaryView {
  id: string;
  title: string;
  description: string | null;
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
        cover_photo_id: true,
        created_by_user_id: true,
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        description: row.description,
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
        cover_photo_id: true,
        created_by_user_id: true,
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
