import { Injectable, NotFoundException } from '@nestjs/common';
import { ChurchMediaType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

import { formatDateOnly } from './bulletin-query.service';

export interface ChurchMediaView {
  id: string;
  media_type: ChurchMediaType;
  title: string;
  description: string | null;
  service_date: string;
  source_type: string;
  external_url: string | null;
  file_id: string | null;
  created_by_user_id: string;
}

@Injectable()
export class ChurchMediaQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listMedia(input: {
    mediaType?: ChurchMediaType;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<ChurchMediaView>> {
    const limit = normalizeLimit(input.limit);
    const where: Prisma.ChurchMediaWhereInput = {
      deleted_at: null,
      ...(input.mediaType !== undefined ? { media_type: input.mediaType } : {}),
      ...(input.cursor !== undefined && input.cursor !== ''
        ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
        : {}),
    };

    const rows = await this.prisma.churchMedia.findMany({
      where,
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: mediaSelect,
    });

    return buildCursorPage(rows.map(toView), limit, (item) => [item.id]);
  }

  async getMedia(mediaId: bigint): Promise<ChurchMediaView> {
    const row = await this.prisma.churchMedia.findFirst({
      where: { id: mediaId, deleted_at: null },
      select: mediaSelect,
    });
    if (row === null) throw new NotFoundException('영상을 찾을 수 없습니다.');
    return toView(row);
  }
}

const mediaSelect = {
  id: true,
  media_type: true,
  title: true,
  description: true,
  service_date: true,
  source_type: true,
  external_url: true,
  file_id: true,
  created_by_user_id: true,
} as const;

function toView(row: {
  id: bigint;
  media_type: ChurchMediaType;
  title: string;
  description: string | null;
  service_date: Date;
  source_type: string;
  external_url: string | null;
  file_id: bigint | null;
  created_by_user_id: bigint;
}): ChurchMediaView {
  return {
    id: row.id.toString(),
    media_type: row.media_type,
    title: row.title,
    description: row.description,
    service_date: formatDateOnly(row.service_date),
    source_type: row.source_type,
    external_url: row.external_url,
    file_id: row.file_id === null ? null : row.file_id.toString(),
    created_by_user_id: row.created_by_user_id.toString(),
  };
}
