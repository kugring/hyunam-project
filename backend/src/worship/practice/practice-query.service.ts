import { Injectable, NotFoundException } from '@nestjs/common';
import {
  PracticeAnnotationType,
  PracticeRenderType,
  PracticeRoomStatus,
  PracticeVersionSource,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import type { WorshipScopeType } from '../shared';
import { loadPracticeRoomOwner } from './practice-room-access';

export interface PracticeItemVersionView {
  id: string;
  practice_room_item_id: string;
  previous_version_id: string | null;
  version_source: PracticeVersionSource;
  version_number: number;
  source_fingerprint: string;
  source_file_id: string | null;
  title_snapshot: string;
  artist_snapshot: string | null;
  sort_order: number;
  performance_key: string | null;
  tempo_note: string | null;
  repeat_note: string | null;
  item_note: string | null;
  created_by_user_id: string;
}

export interface PracticeRenderView {
  id: string;
  practice_item_version_id: string;
  file_id: string;
  render_type: PracticeRenderType;
  requested_by_user_id: string | null;
}

export interface PracticeRoomItemView {
  id: string;
  praise_setlist_item_id: string | null;
  choir_setlist_piece_id: string | null;
  current_version_id: string | null;
  current_version: PracticeItemVersionView | null;
  renders: PracticeRenderView[];
}

export interface PracticeParticipantView {
  user_id: string;
  name: string;
  nickname: string | null;
}

export interface PracticeRoomView {
  id: string;
  team_id: string;
  praise_setlist_id: string | null;
  choir_setlist_id: string | null;
  status: PracticeRoomStatus;
  opened_by_user_id: string;
  opened_at: string;
  closed_at: string | null;
  items: PracticeRoomItemView[];
  participants: PracticeParticipantView[];
}

export interface PracticeAnnotationView {
  id: string;
  practice_item_version_id: string;
  page_number: number;
  annotation_type: PracticeAnnotationType;
  author_user_id: string;
  color: string;
  path: Record<string, unknown> | null;
  x: string | null;
  y: string | null;
  text: string | null;
}

@Injectable()
export class PracticeQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async getRoom(roomId: bigint): Promise<PracticeRoomView> {
    const room = await this.prisma.practiceRoom.findFirst({
      where: { id: roomId, deleted_at: null },
      select: {
        id: true,
        team_id: true,
        praise_setlist_id: true,
        choir_setlist_id: true,
        status: true,
        opened_by_user_id: true,
        opened_at: true,
        closed_at: true,
        items: {
          where: { deleted_at: null },
          select: {
            id: true,
            praise_setlist_item_id: true,
            choir_setlist_piece_id: true,
            current_version_id: true,
            currentVersion: { select: versionSelect },
          },
        },
      },
    });
    if (room === null) throw new NotFoundException('연습방을 찾을 수 없습니다.');

    const versionIds = room.items
      .map((item) => item.current_version_id)
      .filter((id): id is bigint => id !== null);
    const renders =
      versionIds.length === 0
        ? []
        : await this.prisma.practiceRender.findMany({
            where: {
              practice_item_version_id: { in: versionIds },
              deleted_at: null,
            },
            select: renderSelect,
            orderBy: { id: 'asc' },
          });
    const rendersByVersion = new Map<string, PracticeRenderView[]>();
    for (const render of renders) {
      const key = render.practice_item_version_id.toString();
      const list = rendersByVersion.get(key) ?? [];
      list.push(toRenderView(render));
      rendersByVersion.set(key, list);
    }

    const items = room.items
      .map((item) => {
        const currentVersion =
          item.currentVersion === null ? null : toVersionView(item.currentVersion);
        return {
          id: item.id.toString(),
          praise_setlist_item_id: item.praise_setlist_item_id?.toString() ?? null,
          choir_setlist_piece_id: item.choir_setlist_piece_id?.toString() ?? null,
          current_version_id: item.current_version_id?.toString() ?? null,
          current_version: currentVersion,
          renders:
            item.current_version_id === null
              ? []
              : (rendersByVersion.get(item.current_version_id.toString()) ?? []),
          sortOrder: currentVersion?.sort_order ?? Number.MAX_SAFE_INTEGER,
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
      .map(({ sortOrder: _sortOrder, ...item }) => item);

    const owner = await this.prisma.$transaction((tx) => loadPracticeRoomOwner(tx, roomId));
    const participants = await this.listParticipants(owner.scopeType, owner.organizationId);

    return {
      id: room.id.toString(),
      team_id: room.team_id.toString(),
      praise_setlist_id: room.praise_setlist_id?.toString() ?? null,
      choir_setlist_id: room.choir_setlist_id?.toString() ?? null,
      status: room.status,
      opened_by_user_id: room.opened_by_user_id.toString(),
      opened_at: room.opened_at.toISOString(),
      closed_at: room.closed_at?.toISOString() ?? null,
      items,
      participants,
    };
  }

  async listAnnotations(versionId: bigint): Promise<PracticeAnnotationView[]> {
    const version = await this.prisma.practiceItemVersion.findFirst({
      where: { id: versionId, deleted_at: null },
      select: { id: true },
    });
    if (version === null) throw new NotFoundException('연습 버전을 찾을 수 없습니다.');

    const rows = await this.prisma.practiceAnnotation.findMany({
      where: { practice_item_version_id: versionId, deleted_at: null },
      orderBy: [{ page_number: 'asc' }, { id: 'asc' }],
      select: annotationSelect,
    });
    return rows.map(toAnnotationView);
  }

  async listRenders(versionId: bigint): Promise<PracticeRenderView[]> {
    const version = await this.prisma.practiceItemVersion.findFirst({
      where: { id: versionId, deleted_at: null },
      select: { id: true },
    });
    if (version === null) throw new NotFoundException('연습 버전을 찾을 수 없습니다.');

    const rows = await this.prisma.practiceRender.findMany({
      where: { practice_item_version_id: versionId, deleted_at: null },
      orderBy: { id: 'asc' },
      select: renderSelect,
    });
    return rows.map(toRenderView);
  }

  async getVersion(versionId: bigint): Promise<PracticeItemVersionView> {
    const row = await this.prisma.practiceItemVersion.findFirst({
      where: { id: versionId, deleted_at: null },
      select: versionSelect,
    });
    if (row === null) throw new NotFoundException('연습 버전을 찾을 수 없습니다.');
    return toVersionView(row);
  }

  async getAnnotation(annotationId: bigint): Promise<PracticeAnnotationView> {
    const row = await this.prisma.practiceAnnotation.findFirst({
      where: { id: annotationId, deleted_at: null },
      select: annotationSelect,
    });
    if (row === null) throw new NotFoundException('주석을 찾을 수 없습니다.');
    return toAnnotationView(row);
  }

  private async listParticipants(
    scopeType: WorshipScopeType,
    organizationId: bigint,
  ): Promise<PracticeParticipantView[]> {
    if (scopeType === 'PRAISE') {
      const members = await this.prisma.praiseMember.findMany({
        where: { praise_id: organizationId, deleted_at: null, user: { deleted_at: null } },
        orderBy: { id: 'asc' },
        select: {
          user: { select: { id: true, name: true, nickname: true } },
        },
      });
      return members.map((member) => ({
        user_id: member.user.id.toString(),
        name: member.user.name,
        nickname: member.user.nickname,
      }));
    }

    const members = await this.prisma.choirMember.findMany({
      where: { choir_id: organizationId, deleted_at: null, user: { deleted_at: null } },
      orderBy: { id: 'asc' },
      select: {
        user: { select: { id: true, name: true, nickname: true } },
      },
    });
    return members.map((member) => ({
      user_id: member.user.id.toString(),
      name: member.user.name,
      nickname: member.user.nickname,
    }));
  }
}

const versionSelect = {
  id: true,
  practice_room_item_id: true,
  previous_version_id: true,
  version_source: true,
  version_number: true,
  source_fingerprint: true,
  source_file_id: true,
  title_snapshot: true,
  artist_snapshot: true,
  sort_order: true,
  performance_key: true,
  tempo_note: true,
  repeat_note: true,
  item_note: true,
  created_by_user_id: true,
} as const;

const renderSelect = {
  id: true,
  practice_item_version_id: true,
  file_id: true,
  render_type: true,
  requested_by_user_id: true,
} as const;

const annotationSelect = {
  id: true,
  practice_item_version_id: true,
  page_number: true,
  annotation_type: true,
  author_user_id: true,
  color: true,
  path: true,
  x: true,
  y: true,
  text: true,
} as const;

function toVersionView(row: {
  id: bigint;
  practice_room_item_id: bigint;
  previous_version_id: bigint | null;
  version_source: PracticeVersionSource;
  version_number: number;
  source_fingerprint: string;
  source_file_id: bigint | null;
  title_snapshot: string;
  artist_snapshot: string | null;
  sort_order: number;
  performance_key: string | null;
  tempo_note: string | null;
  repeat_note: string | null;
  item_note: string | null;
  created_by_user_id: bigint;
}): PracticeItemVersionView {
  return {
    id: row.id.toString(),
    practice_room_item_id: row.practice_room_item_id.toString(),
    previous_version_id: row.previous_version_id?.toString() ?? null,
    version_source: row.version_source,
    version_number: row.version_number,
    source_fingerprint: row.source_fingerprint,
    source_file_id: row.source_file_id?.toString() ?? null,
    title_snapshot: row.title_snapshot,
    artist_snapshot: row.artist_snapshot,
    sort_order: row.sort_order,
    performance_key: row.performance_key,
    tempo_note: row.tempo_note,
    repeat_note: row.repeat_note,
    item_note: row.item_note,
    created_by_user_id: row.created_by_user_id.toString(),
  };
}

function toRenderView(row: {
  id: bigint;
  practice_item_version_id: bigint;
  file_id: bigint;
  render_type: PracticeRenderType;
  requested_by_user_id: bigint | null;
}): PracticeRenderView {
  return {
    id: row.id.toString(),
    practice_item_version_id: row.practice_item_version_id.toString(),
    file_id: row.file_id.toString(),
    render_type: row.render_type,
    requested_by_user_id: row.requested_by_user_id?.toString() ?? null,
  };
}

function toAnnotationView(row: {
  id: bigint;
  practice_item_version_id: bigint;
  page_number: number;
  annotation_type: PracticeAnnotationType;
  author_user_id: bigint;
  color: string;
  path: Prisma.JsonValue | null;
  x: Prisma.Decimal | null;
  y: Prisma.Decimal | null;
  text: string | null;
}): PracticeAnnotationView {
  return {
    id: row.id.toString(),
    practice_item_version_id: row.practice_item_version_id.toString(),
    page_number: row.page_number,
    annotation_type: row.annotation_type,
    author_user_id: row.author_user_id.toString(),
    color: row.color,
    path: normalizeJsonObject(row.path),
    x: row.x?.toString() ?? null,
    y: row.y?.toString() ?? null,
    text: row.text,
  };
}

function normalizeJsonObject(value: Prisma.JsonValue | null): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}
