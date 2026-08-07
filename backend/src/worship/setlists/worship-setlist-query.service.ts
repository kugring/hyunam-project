import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatDateOnly } from '@/church/content';
import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { canAccessWorshipOrganization } from '../access/worship-org-access';

export interface PraiseSetlistItemView {
  id: string;
  song_id: string;
  sort_order: number;
  performance_key: string | null;
  tempo_note: string | null;
  repeat_note: string | null;
  duration_seconds: number | null;
  source_score_file_id: string | null;
}

export interface PraiseSetlistView {
  id: string;
  praise_id: string;
  service_occurrence_id: string | null;
  title: string;
  service_date: string;
  scripture_reference: string | null;
  theme: string | null;
  leader_note: string | null;
  created_by_user_id: string;
  total_duration_seconds?: number;
  duration_unknown_count?: number;
  items?: PraiseSetlistItemView[];
}

export interface ChoirSetlistPieceView {
  id: string;
  title: string;
  sort_order: number;
  duration_seconds: number | null;
  score_file_id: string | null;
  note: string | null;
}

export interface ChoirSetlistView {
  id: string;
  choir_id: string;
  service_occurrence_id: string | null;
  title: string;
  service_date: string;
  note: string | null;
  created_by_user_id: string;
  total_duration_seconds?: number;
  duration_unknown_count?: number;
  pieces?: ChoirSetlistPieceView[];
}

@Injectable()
export class WorshipSetlistQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async listPraiseSetlists(input: {
    actorUserId: bigint;
    praiseId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<PraiseSetlistView>> {
    await this.requireOrgAccess(input.actorUserId, 'praise', input.praiseId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.praiseSetlist.findMany({
      where: {
        praise_id: input.praiseId,
        deleted_at: null,
        ...setlistCursorWhere(input.cursor),
      },
      orderBy: [{ service_date: 'desc' }, { id: 'desc' }],
      take: cursorTake(limit),
      select: praiseSetlistSelect,
    });
    return buildCursorPage(
      rows.map((row) => toPraiseSetlistView(row)),
      limit,
      (item) => [item.service_date, item.id],
    );
  }

  async getPraiseSetlist(
    actorUserId: bigint,
    setlistId: bigint,
    includeItems = true,
  ): Promise<PraiseSetlistView> {
    const row = await this.prisma.praiseSetlist.findFirst({
      where: { id: setlistId, deleted_at: null },
      select: praiseSetlistSelect,
    });
    if (row === null) throw new NotFoundException('콘티를 찾을 수 없습니다.');
    await this.requireOrgAccess(actorUserId, 'praise', row.praise_id);
    const view = toPraiseSetlistView(row);
    if (!includeItems) return view;
    const items = await this.prisma.praiseSetlistItem.findMany({
      where: { praise_setlist_id: setlistId, deleted_at: null },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: praiseItemSelect,
    });
    const itemViews = items.map(toPraiseItemView);
    return {
      ...view,
      ...summarizeDurations(itemViews.map((item) => item.duration_seconds)),
      items: itemViews,
    };
  }

  async getPraiseSetlistItem(
    actorUserId: bigint,
    itemId: bigint,
  ): Promise<PraiseSetlistItemView> {
    const item = await this.prisma.praiseSetlistItem.findFirst({
      where: { id: itemId, deleted_at: null },
      select: { ...praiseItemSelect, praise_setlist_id: true },
    });
    if (item === null) throw new NotFoundException('콘티 곡을 찾을 수 없습니다.');
    await this.getPraiseSetlist(actorUserId, item.praise_setlist_id, false);
    return toPraiseItemView(item);
  }

  async listChoirSetlists(input: {
    actorUserId: bigint;
    choirId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<ChoirSetlistView>> {
    await this.requireOrgAccess(input.actorUserId, 'choir', input.choirId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.choirSetlist.findMany({
      where: {
        choir_id: input.choirId,
        deleted_at: null,
        ...setlistCursorWhere(input.cursor),
      },
      orderBy: [{ service_date: 'desc' }, { id: 'desc' }],
      take: cursorTake(limit),
      select: choirSetlistSelect,
    });
    return buildCursorPage(
      rows.map((row) => toChoirSetlistView(row)),
      limit,
      (item) => [item.service_date, item.id],
    );
  }

  async getChoirSetlist(
    actorUserId: bigint,
    setlistId: bigint,
    includePieces = true,
  ): Promise<ChoirSetlistView> {
    const row = await this.prisma.choirSetlist.findFirst({
      where: { id: setlistId, deleted_at: null },
      select: choirSetlistSelect,
    });
    if (row === null) throw new NotFoundException('콘티를 찾을 수 없습니다.');
    await this.requireOrgAccess(actorUserId, 'choir', row.choir_id);
    const view = toChoirSetlistView(row);
    if (!includePieces) return view;
    const pieces = await this.prisma.choirSetlistPiece.findMany({
      where: { choir_setlist_id: setlistId, deleted_at: null },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: choirPieceSelect,
    });
    const pieceViews = pieces.map(toChoirPieceView);
    return {
      ...view,
      ...summarizeDurations(pieceViews.map((piece) => piece.duration_seconds)),
      pieces: pieceViews,
    };
  }

  async getChoirSetlistPiece(
    actorUserId: bigint,
    pieceId: bigint,
  ): Promise<ChoirSetlistPieceView> {
    const piece = await this.prisma.choirSetlistPiece.findFirst({
      where: { id: pieceId, deleted_at: null },
      select: { ...choirPieceSelect, choir_setlist_id: true },
    });
    if (piece === null) throw new NotFoundException('콘티 곡목을 찾을 수 없습니다.');
    await this.getChoirSetlist(actorUserId, piece.choir_setlist_id, false);
    return toChoirPieceView(piece);
  }

  private async requireOrgAccess(
    actorUserId: bigint,
    kind: 'praise' | 'choir',
    organizationId: bigint,
  ): Promise<void> {
    const allowed = await canAccessWorshipOrganization({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: actorUserId,
      kind,
      organizationId,
    });
    if (!allowed) {
      throw new ForbiddenException(
        kind === 'praise' ? '찬양팀 열람 권한이 없습니다.' : '성가대 열람 권한이 없습니다.',
      );
    }
  }
}

const praiseSetlistSelect = {
  id: true,
  praise_id: true,
  service_occurrence_id: true,
  title: true,
  service_date: true,
  scripture_reference: true,
  theme: true,
  leader_note: true,
  created_by_id: true,
} as const;

const praiseItemSelect = {
  id: true,
  song_id: true,
  sort_order: true,
  performance_key: true,
  tempo_note: true,
  repeat_note: true,
  duration_seconds: true,
  source_score_file_id: true,
} as const;

const choirSetlistSelect = {
  id: true,
  choir_id: true,
  service_occurrence_id: true,
  title: true,
  service_date: true,
  note: true,
  created_by_id: true,
} as const;

const choirPieceSelect = {
  id: true,
  title: true,
  sort_order: true,
  duration_seconds: true,
  score_file_id: true,
  note: true,
} as const;

function summarizeDurations(durations: readonly (number | null)[]): {
  total_duration_seconds: number;
  duration_unknown_count: number;
} {
  let total = 0;
  let unknown = 0;
  for (const duration of durations) {
    if (duration === null) {
      unknown += 1;
    } else {
      total += duration;
    }
  }
  return { total_duration_seconds: total, duration_unknown_count: unknown };
}

function toPraiseSetlistView(row: {
  id: bigint;
  praise_id: bigint;
  service_occurrence_id: bigint | null;
  title: string;
  service_date: Date;
  scripture_reference: string | null;
  theme: string | null;
  leader_note: string | null;
  created_by_id: bigint;
}): PraiseSetlistView {
  return {
    id: row.id.toString(),
    praise_id: row.praise_id.toString(),
    service_occurrence_id: row.service_occurrence_id?.toString() ?? null,
    title: row.title,
    service_date: formatDateOnly(row.service_date),
    scripture_reference: row.scripture_reference,
    theme: row.theme,
    leader_note: row.leader_note,
    created_by_user_id: row.created_by_id.toString(),
  };
}

function toPraiseItemView(row: {
  id: bigint;
  song_id: bigint;
  sort_order: number;
  performance_key: string | null;
  tempo_note: string | null;
  repeat_note: string | null;
  duration_seconds: number | null;
  source_score_file_id: bigint | null;
}): PraiseSetlistItemView {
  return {
    id: row.id.toString(),
    song_id: row.song_id.toString(),
    sort_order: row.sort_order,
    performance_key: row.performance_key,
    tempo_note: row.tempo_note,
    repeat_note: row.repeat_note,
    duration_seconds: row.duration_seconds,
    source_score_file_id: row.source_score_file_id?.toString() ?? null,
  };
}

function toChoirSetlistView(row: {
  id: bigint;
  choir_id: bigint;
  service_occurrence_id: bigint | null;
  title: string;
  service_date: Date;
  note: string | null;
  created_by_id: bigint;
}): ChoirSetlistView {
  return {
    id: row.id.toString(),
    choir_id: row.choir_id.toString(),
    service_occurrence_id: row.service_occurrence_id?.toString() ?? null,
    title: row.title,
    service_date: formatDateOnly(row.service_date),
    note: row.note,
    created_by_user_id: row.created_by_id.toString(),
  };
}

function toChoirPieceView(row: {
  id: bigint;
  title: string;
  sort_order: number;
  duration_seconds: number | null;
  score_file_id: bigint | null;
  note: string | null;
}): ChoirSetlistPieceView {
  return {
    id: row.id.toString(),
    title: row.title,
    sort_order: row.sort_order,
    duration_seconds: row.duration_seconds,
    score_file_id: row.score_file_id?.toString() ?? null,
    note: row.note,
  };
}

function setlistCursorWhere(cursor: string | undefined): {
  OR?: Array<
    | { service_date: { lt: Date } }
    | { service_date: Date; id: { lt: bigint } }
  >;
} {
  if (cursor === undefined || cursor === '') return {};
  const [serviceDate, id] = decodeCursor(cursor, 2);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) {
    throw new BadRequestException({
      code: 'INVALID_CURSOR',
      message: '커서를 확인해 주세요.',
      details: {},
    });
  }
  const cursorDate = new Date(`${serviceDate}T00:00:00.000Z`);
  const cursorId = BigInt(id);
  return {
    OR: [
      { service_date: { lt: cursorDate } },
      { service_date: cursorDate, id: { lt: cursorId } },
    ],
  };
}
