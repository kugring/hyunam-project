import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChoirVoicePart, LineupStatus } from '@prisma/client';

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

export interface PraiseLineupAssignmentView {
  id: string;
  user_id: string;
  part: string;
}

export interface PraiseLineupView {
  id: string;
  praise_id: string;
  service_occurrence_id: string | null;
  service_date: string;
  status: LineupStatus;
  note: string | null;
  created_by_user_id: string;
  assignments?: PraiseLineupAssignmentView[];
}

export interface ChoirLineupAssignmentView {
  id: string;
  user_id: string;
  voice_part: ChoirVoicePart;
}

export interface ChoirLineupView {
  id: string;
  choir_id: string;
  service_occurrence_id: string | null;
  service_date: string;
  status: LineupStatus;
  note: string | null;
  created_by_user_id: string;
  assignments?: ChoirLineupAssignmentView[];
}

@Injectable()
export class WorshipLineupQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async listPraiseLineups(input: {
    actorUserId: bigint;
    praiseId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<PraiseLineupView>> {
    await this.requireOrgAccess(input.actorUserId, 'praise', input.praiseId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.praiseLineup.findMany({
      where: {
        praise_id: input.praiseId,
        deleted_at: null,
        ...lineupCursorWhere(input.cursor),
      },
      orderBy: [{ service_date: 'desc' }, { id: 'desc' }],
      take: cursorTake(limit),
      select: praiseLineupSelect,
    });
    return buildCursorPage(
      rows.map(toPraiseLineupView),
      limit,
      (item) => [item.service_date, item.id],
    );
  }

  async getPraiseLineup(
    actorUserId: bigint,
    lineupId: bigint,
    includeAssignments = true,
  ): Promise<PraiseLineupView> {
    const row = await this.prisma.praiseLineup.findFirst({
      where: { id: lineupId, deleted_at: null },
      select: praiseLineupSelect,
    });
    if (row === null) throw new NotFoundException('편성을 찾을 수 없습니다.');
    await this.requireOrgAccess(actorUserId, 'praise', row.praise_id);
    const view = toPraiseLineupView(row);
    if (!includeAssignments) return view;
    const assignments = await this.prisma.praiseLineupAssignment.findMany({
      where: { praise_lineup_id: lineupId, deleted_at: null },
      orderBy: [{ id: 'asc' }],
      select: praiseAssignmentSelect,
    });
    return { ...view, assignments: assignments.map(toPraiseAssignmentView) };
  }

  async getPraiseLineupAssignment(
    actorUserId: bigint,
    assignmentId: bigint,
  ): Promise<PraiseLineupAssignmentView> {
    const row = await this.prisma.praiseLineupAssignment.findFirst({
      where: { id: assignmentId, deleted_at: null },
      select: { ...praiseAssignmentSelect, praise_lineup_id: true },
    });
    if (row === null) throw new NotFoundException('배정을 찾을 수 없습니다.');
    await this.getPraiseLineup(actorUserId, row.praise_lineup_id, false);
    return toPraiseAssignmentView(row);
  }

  async listChoirLineups(input: {
    actorUserId: bigint;
    choirId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<ChoirLineupView>> {
    await this.requireOrgAccess(input.actorUserId, 'choir', input.choirId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.choirLineup.findMany({
      where: {
        choir_id: input.choirId,
        deleted_at: null,
        ...lineupCursorWhere(input.cursor),
      },
      orderBy: [{ service_date: 'desc' }, { id: 'desc' }],
      take: cursorTake(limit),
      select: choirLineupSelect,
    });
    return buildCursorPage(
      rows.map(toChoirLineupView),
      limit,
      (item) => [item.service_date, item.id],
    );
  }

  async getChoirLineup(
    actorUserId: bigint,
    lineupId: bigint,
    includeAssignments = true,
  ): Promise<ChoirLineupView> {
    const row = await this.prisma.choirLineup.findFirst({
      where: { id: lineupId, deleted_at: null },
      select: choirLineupSelect,
    });
    if (row === null) throw new NotFoundException('편성을 찾을 수 없습니다.');
    await this.requireOrgAccess(actorUserId, 'choir', row.choir_id);
    const view = toChoirLineupView(row);
    if (!includeAssignments) return view;
    const assignments = await this.prisma.choirLineupAssignment.findMany({
      where: { choir_lineup_id: lineupId, deleted_at: null },
      orderBy: [{ id: 'asc' }],
      select: choirAssignmentSelect,
    });
    return { ...view, assignments: assignments.map(toChoirAssignmentView) };
  }

  async getChoirLineupAssignment(
    actorUserId: bigint,
    assignmentId: bigint,
  ): Promise<ChoirLineupAssignmentView> {
    const row = await this.prisma.choirLineupAssignment.findFirst({
      where: { id: assignmentId, deleted_at: null },
      select: { ...choirAssignmentSelect, choir_lineup_id: true },
    });
    if (row === null) throw new NotFoundException('배정을 찾을 수 없습니다.');
    await this.getChoirLineup(actorUserId, row.choir_lineup_id, false);
    return toChoirAssignmentView(row);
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

const praiseLineupSelect = {
  id: true,
  praise_id: true,
  service_occurrence_id: true,
  service_date: true,
  status: true,
  note: true,
  created_by_id: true,
} as const;

const praiseAssignmentSelect = {
  id: true,
  user_id: true,
  part: true,
} as const;

const choirLineupSelect = {
  id: true,
  choir_id: true,
  service_occurrence_id: true,
  service_date: true,
  status: true,
  note: true,
  created_by_id: true,
} as const;

const choirAssignmentSelect = {
  id: true,
  user_id: true,
  voice_part: true,
} as const;

function toPraiseLineupView(row: {
  id: bigint;
  praise_id: bigint;
  service_occurrence_id: bigint | null;
  service_date: Date;
  status: LineupStatus;
  note: string | null;
  created_by_id: bigint;
}): PraiseLineupView {
  return {
    id: row.id.toString(),
    praise_id: row.praise_id.toString(),
    service_occurrence_id: row.service_occurrence_id?.toString() ?? null,
    service_date: formatDateOnly(row.service_date),
    status: row.status,
    note: row.note,
    created_by_user_id: row.created_by_id.toString(),
  };
}

function toPraiseAssignmentView(row: {
  id: bigint;
  user_id: bigint;
  part: string;
}): PraiseLineupAssignmentView {
  return {
    id: row.id.toString(),
    user_id: row.user_id.toString(),
    part: row.part,
  };
}

function toChoirLineupView(row: {
  id: bigint;
  choir_id: bigint;
  service_occurrence_id: bigint | null;
  service_date: Date;
  status: LineupStatus;
  note: string | null;
  created_by_id: bigint;
}): ChoirLineupView {
  return {
    id: row.id.toString(),
    choir_id: row.choir_id.toString(),
    service_occurrence_id: row.service_occurrence_id?.toString() ?? null,
    service_date: formatDateOnly(row.service_date),
    status: row.status,
    note: row.note,
    created_by_user_id: row.created_by_id.toString(),
  };
}

function toChoirAssignmentView(row: {
  id: bigint;
  user_id: bigint;
  voice_part: ChoirVoicePart;
}): ChoirLineupAssignmentView {
  return {
    id: row.id.toString(),
    user_id: row.user_id.toString(),
    voice_part: row.voice_part,
  };
}

function lineupCursorWhere(cursor: string | undefined): {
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
