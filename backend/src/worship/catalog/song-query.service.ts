import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { formatDateOnly } from '@/church/content';
import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

import type { SongListStatus } from './dto/songs.dto';

export interface SongView {
  id: string;
  title: string;
  artist: string | null;
  default_key: string | null;
  tags: string[] | null;
  note: string | null;
  deleted_at: string | null;
  last_scheduled_at: string | null;
  setlist_use_count: number;
}

interface SongUsageStat {
  last_scheduled_at: string | null;
  setlist_use_count: number;
}

@Injectable()
export class SongQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listSongs(input: {
    q?: string;
    status?: SongListStatus;
    tag?: string;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<SongView>> {
    const limit = normalizeLimit(input.limit);
    const q = normalizeQuery(input.q);
    const status = input.status ?? 'ACTIVE';
    const tag = normalizeTag(input.tag);
    const rows = await this.prisma.song.findMany({
      where: {
        deleted_at: status === 'ACTIVE' ? null : { not: null },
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
        ...(tag === null ? {} : { tags: { array_contains: tag } }),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: songSelect,
    });
    const usageBySongId = await this.loadUsageStats(rows.map((row) => row.id));
    return buildCursorPage(
      rows.map((row) => toSongView(row, usageBySongId.get(row.id) ?? EMPTY_USAGE)),
      limit,
      (item) => [item.id],
    );
  }

  async getSong(songId: bigint): Promise<SongView> {
    const row = await this.prisma.song.findFirst({
      where: { id: songId, deleted_at: null },
      select: songSelect,
    });
    if (row === null) throw new NotFoundException('곡을 찾을 수 없습니다.');
    const usageBySongId = await this.loadUsageStats([row.id]);
    return toSongView(row, usageBySongId.get(row.id) ?? EMPTY_USAGE);
  }

  /** 활성 곡 태그 사전. 중복 제거·가나다 정렬. */
  async listSongTags(): Promise<string[]> {
    const rows = await this.prisma.song.findMany({
      where: { deleted_at: null },
      select: { tags: true },
    });
    const tags = new Set<string>();
    for (const row of rows) {
      for (const tag of normalizeTagsView(row.tags) ?? []) {
        tags.add(tag);
      }
    }
    return [...tags].sort((left, right) => left.localeCompare(right, 'ko'));
  }

  /**
   * 페이지(또는 단건) song_id 집합에 대한 사용 이력을 한 번의 조회로 모은다.
   * Praise 활성 콘티·활성 항목만 센다. ChoirSetlistPiece는 Song을 참조하지 않는다.
   */
  private async loadUsageStats(songIds: readonly bigint[]): Promise<Map<bigint, SongUsageStat>> {
    const stats = new Map<bigint, SongUsageStat>();
    if (songIds.length === 0) return stats;

    const rows = await this.prisma.praiseSetlistItem.findMany({
      where: {
        song_id: { in: [...songIds] },
        deleted_at: null,
        praiseSetlist: { deleted_at: null },
      },
      select: {
        song_id: true,
        praiseSetlist: { select: { service_date: true } },
      },
    });

    for (const songId of songIds) {
      stats.set(songId, { last_scheduled_at: null, setlist_use_count: 0 });
    }
    for (const row of rows) {
      const current = stats.get(row.song_id) ?? {
        last_scheduled_at: null,
        setlist_use_count: 0,
      };
      const serviceDate = formatDateOnly(row.praiseSetlist.service_date);
      const last =
        current.last_scheduled_at === null || serviceDate > current.last_scheduled_at
          ? serviceDate
          : current.last_scheduled_at;
      stats.set(row.song_id, {
        last_scheduled_at: last,
        setlist_use_count: current.setlist_use_count + 1,
      });
    }
    return stats;
  }
}

const EMPTY_USAGE: SongUsageStat = { last_scheduled_at: null, setlist_use_count: 0 };

const songSelect = {
  id: true,
  title: true,
  artist: true,
  default_key: true,
  tags: true,
  note: true,
  deleted_at: true,
} as const;

function toSongView(
  row: {
    id: bigint;
    title: string;
    artist: string | null;
    default_key: string | null;
    tags: Prisma.JsonValue | null;
    note: string | null;
    deleted_at: Date | null;
  },
  usage: SongUsageStat,
): SongView {
  return {
    id: row.id.toString(),
    title: row.title,
    artist: row.artist,
    default_key: row.default_key,
    tags: normalizeTagsView(row.tags),
    note: row.note,
    deleted_at: row.deleted_at?.toISOString() ?? null,
    last_scheduled_at: usage.last_scheduled_at,
    setlist_use_count: usage.setlist_use_count,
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

function normalizeTag(tag: string | undefined): string | null {
  if (tag === undefined) return null;
  const trimmed = tag.trim();
  return trimmed.length === 0 ? null : trimmed;
}
