import { Injectable, NotFoundException } from '@nestjs/common';
import { CueKind, Prisma, TagKind } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  normalizeLimit,
  type CursorPage,
} from '@/common/http';
import { BadRequestException } from '@nestjs/common';

export type SongListStatus = 'ACTIVE' | 'ARCHIVED';

export interface SongListItemView {
  id: string;
  primary_title: string;
  /** 검색어가 별칭에 걸렸으면 어떤 별칭인지. 왜 나왔는지 보이지 않으면 결과를 믿기 어렵다. */
  matched_alias: string | null;
  primary_artist: string | null;
  tags: string[];
}

export interface SongDetailView {
  id: string;
  primary_title: string;
  note: string | null;
  aliases: Array<{ id: string; title: string }>;
  tags: Array<{ id: string; name: string; kind: TagKind }>;
  renditions: Array<{
    id: string;
    artist: string | null;
    original_key: string | null;
    duration_seconds: number | null;
    youtube_url: string | null;
    source_note: string | null;
    is_primary: boolean;
    scores: Array<{ id: string; file_id: string; key: string | null; page_count: number | null }>;
    parts: Array<{ id: string; code: string; label: string | null; sort_order: number }>;
  }>;
}

export interface SongUsageView {
  praise_id: string;
  praise_title: string;
  scheduled_at: string;
  theme: string | null;
  scripture_reference: string | null;
  performance_key: string | null;
}

@Injectable()
export class SongQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(input: {
    q?: string;
    status?: SongListStatus;
    tags?: string[];
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<SongListItemView>> {
    const limit = normalizeLimit(input.limit);
    const archived = input.status === 'ARCHIVED';
    const query = input.q?.trim();

    const where: Prisma.SongWhereInput = {
      deleted_at: archived ? { not: null } : null,
      ...idCursorWhere(input.cursor),
      // 다중 태그는 AND다. 조인 테이블이라 가능해졌다(구 JSON 단일 태그와 다름).
      ...(input.tags === undefined || input.tags.length === 0
        ? {}
        : {
            AND: input.tags.map((tag) => ({
              songTags: { some: { deleted_at: null, tag: { name: tag, deleted_at: null } } },
            })),
          }),
      ...(query === undefined || query.length === 0
        ? {}
        : {
            OR: [
              { primary_title: { contains: query } },
              { aliases: { some: { deleted_at: null, title: { contains: query } } } },
              { renditions: { some: { deleted_at: null, artist: { contains: query } } } },
            ],
          }),
    };

    const rows = await this.prisma.song.findMany({
      where,
      orderBy: { id: 'asc' },
      take: cursorTake(limit),
      select: {
        id: true,
        primary_title: true,
        aliases: { where: { deleted_at: null }, select: { title: true } },
        renditions: {
          where: { deleted_at: null },
          orderBy: [{ is_primary: 'desc' }, { id: 'asc' }],
          take: 1,
          select: { artist: true },
        },
        songTags: {
          where: { deleted_at: null },
          select: { tag: { select: { name: true } } },
        },
      },
    });

    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        primary_title: row.primary_title,
        matched_alias:
          query === undefined || query.length === 0
            ? null
            : (row.aliases.find((alias) => alias.title.includes(query))?.title ?? null),
        primary_artist: row.renditions[0]?.artist ?? null,
        tags: row.songTags.map((songTag) => songTag.tag.name),
      })),
      limit,
      (item) => [item.id],
    );
  }

  async getSong(songId: bigint): Promise<SongDetailView> {
    const row = await this.prisma.song.findFirst({
      where: { id: songId, deleted_at: null },
      select: {
        id: true,
        primary_title: true,
        note: true,
        aliases: {
          where: { deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: { id: true, title: true },
        },
        songTags: {
          where: { deleted_at: null },
          select: { tag: { select: { id: true, name: true, kind: true } } },
        },
        renditions: {
          where: { deleted_at: null },
          orderBy: [{ is_primary: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            artist: true,
            original_key: true,
            duration_seconds: true,
            youtube_url: true,
            source_note: true,
            is_primary: true,
            scores: {
              where: { deleted_at: null },
              orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
              select: { id: true, file_id: true, key: true, page_count: true },
            },
            parts: {
              where: { deleted_at: null },
              orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
              select: { id: true, code: true, label: true, sort_order: true },
            },
          },
        },
      },
    });
    if (row === null) throw new NotFoundException('곡을 찾을 수 없습니다.');

    return {
      id: row.id.toString(),
      primary_title: row.primary_title,
      note: row.note,
      aliases: row.aliases.map((alias) => ({ id: alias.id.toString(), title: alias.title })),
      tags: row.songTags.map((songTag) => ({
        id: songTag.tag.id.toString(),
        name: songTag.tag.name,
        kind: songTag.tag.kind,
      })),
      renditions: row.renditions.map((rendition) => ({
        id: rendition.id.toString(),
        artist: rendition.artist,
        original_key: rendition.original_key,
        duration_seconds: rendition.duration_seconds,
        youtube_url: rendition.youtube_url,
        source_note: rendition.source_note,
        is_primary: rendition.is_primary,
        scores: rendition.scores.map((score) => ({
          id: score.id.toString(),
          file_id: score.file_id.toString(),
          key: score.key,
          page_count: score.page_count,
        })),
        parts: rendition.parts.map((part) => ({
          id: part.id.toString(),
          code: part.code,
          label: part.label,
          sort_order: part.sort_order,
        })),
      })),
    };
  }

  /**
   * 이 곡을 부른 예배 이력. 집계 컬럼을 두지 않고 `Cue → SetList → Praise` 조인으로 파생한다.
   * 언제·무슨 말씀에·무슨 키로 했는지가 한 줄에 같이 보여야 참고가 된다.
   */
  async listUsages(songId: bigint): Promise<{ items: SongUsageView[] }> {
    const rows = await this.prisma.cue.findMany({
      where: {
        song_id: songId,
        kind: CueKind.TRACK,
        deleted_at: null,
        setList: { deleted_at: null, praise_id: { not: null } },
      },
      orderBy: { id: 'desc' },
      take: 100,
      select: {
        performance_key: true,
        setList: {
          select: {
            praise: {
              select: {
                id: true,
                title: true,
                scheduled_at: true,
                theme: true,
                scripture_reference: true,
                deleted_at: true,
              },
            },
          },
        },
      },
    });

    const items = rows
      .map((row) => row.setList.praise)
      .filter((praise): praise is NonNullable<typeof praise> => praise !== null)
      .filter((praise) => praise.deleted_at === null)
      .map((praise, index) => ({
        praise_id: praise.id.toString(),
        praise_title: praise.title,
        scheduled_at: praise.scheduled_at.toISOString(),
        theme: praise.theme,
        scripture_reference: praise.scripture_reference,
        performance_key: rows[index]?.performance_key ?? null,
      }))
      .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));

    return { items };
  }

  /** 태그 사전. 종류로 걸러 인도자가 용도 태그만 훑을 수 있게 한다. */
  async listTags(kind?: TagKind): Promise<{ items: Array<{ name: string; kind: TagKind }> }> {
    const rows = await this.prisma.tag.findMany({
      where: { deleted_at: null, ...(kind === undefined ? {} : { kind }) },
      orderBy: [{ kind: 'asc' }, { name: 'asc' }],
      select: { name: true, kind: true },
    });
    return { items: rows };
  }
}

function idCursorWhere(cursor: string | undefined): { id?: { gt: bigint } } {
  if (cursor === undefined || cursor === '') return {};
  const [id] = decodeCursor(cursor, 1);
  if (!/^[1-9]\d*$/.test(id!)) {
    throw new BadRequestException({
      code: 'INVALID_CURSOR',
      message: '커서를 확인해 주세요.',
      details: {},
    });
  }
  return { id: { gt: BigInt(id!) } };
}
