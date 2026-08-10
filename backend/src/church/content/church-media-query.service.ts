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
  /*
   * 설교자. 내부 사역자면 User에서 이름·직책이 따라오고, 초청 강사면 이름만 있다.
   * 공개 화면이 `GET /users`를 못 부르므로 여기서 이름을 만들어 보낸다.
   */
  preacher_user_id: string | null;
  preacher_name: string | null;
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
  preacher_user_id: true,
  preacher_name: true,
  /*
   * 설교자 User를 `deleted_at`으로 거르지 않는다 — 목사님이 교회를 떠나도
   * 과거 설교의 설교자 표기는 남아야 한다.
   */
  preacher: { select: { name: true, churchPosition: { select: { name: true } } } },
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
  preacher_user_id: bigint | null;
  preacher_name: string | null;
  preacher: { name: string; churchPosition: { name: string } } | null;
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
    preacher_user_id: row.preacher_user_id === null ? null : row.preacher_user_id.toString(),
    // '김현암 목사'처럼 직책까지 붙인다. 이름만으로는 누구인지 덜 분명하다.
    preacher_name:
      row.preacher !== null
        ? `${row.preacher.name} ${row.preacher.churchPosition.name}`
        : row.preacher_name,
    file_id: row.file_id === null ? null : row.file_id.toString(),
    created_by_user_id: row.created_by_user_id.toString(),
  };
}
