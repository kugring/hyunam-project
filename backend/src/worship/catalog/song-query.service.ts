import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

export interface SongView {
  id: string;
  title: string;
  artist: string | null;
  default_key: string | null;
  tags: string[] | null;
  note: string | null;
}

@Injectable()
export class SongQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listSongs(input: {
    q?: string;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<SongView>> {
    const limit = normalizeLimit(input.limit);
    const q = normalizeQuery(input.q);
    const rows = await this.prisma.song.findMany({
      where: {
        deleted_at: null,
        ...(input.cursor !== undefined && input.cursor !== ''
          ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
          : {}),
        ...(q === null
          ? {}
          : {
              OR: [
                { title: { contains: q } },
                { artist: { contains: q } },
              ],
            }),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: songSelect,
    });
    return buildCursorPage(rows.map(toSongView), limit, (item) => [item.id]);
  }

  async getSong(songId: bigint): Promise<SongView> {
    const row = await this.prisma.song.findFirst({
      where: { id: songId, deleted_at: null },
      select: songSelect,
    });
    if (row === null) throw new NotFoundException('곡을 찾을 수 없습니다.');
    return toSongView(row);
  }
}

const songSelect = {
  id: true,
  title: true,
  artist: true,
  default_key: true,
  tags: true,
  note: true,
} as const;

function toSongView(row: {
  id: bigint;
  title: string;
  artist: string | null;
  default_key: string | null;
  tags: Prisma.JsonValue | null;
  note: string | null;
}): SongView {
  return {
    id: row.id.toString(),
    title: row.title,
    artist: row.artist,
    default_key: row.default_key,
    tags: normalizeTagsView(row.tags),
    note: row.note,
  };
}

function normalizeTagsView(value: Prisma.JsonValue | null): string[] | null {
  if (value === null) return null;
  if (!Array.isArray(value)) return null;
  const tags = value.filter((item): item is string => typeof item === 'string');
  return tags.length === 0 ? null : tags;
}

function normalizeQuery(q: string | undefined): string | null {
  if (q === undefined) return null;
  const trimmed = q.trim();
  return trimmed.length === 0 ? null : trimmed;
}
