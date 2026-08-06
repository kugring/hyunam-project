import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';
import { PositionLevelService } from '@/identity/positions/position-level.service';

const MANAGE_LEVEL = 80;

export interface UserSummaryView {
  id: string;
  name: string;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  position: {
    id: string;
    code: string;
    name: string;
    authority_level: number;
  };
}

export interface UserMembershipView {
  kind: 'praise' | 'choir' | 'department' | 'other';
  organization_id: string;
  organization_name: string;
  member_id: string;
  role_or_part: string | null;
  is_leader: boolean;
}

const userSelect = {
  id: true,
  name: true,
  nickname: true,
  email: true,
  phone_number: true,
  churchPosition: {
    select: {
      id: true,
      code: true,
      name: true,
      authority_level: true,
      deleted_at: true,
    },
  },
} as const;

@Injectable()
export class UserQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async listUsers(input: {
    actorUserId: bigint;
    q?: string;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<UserSummaryView>> {
    await this.positionLevelService.requireLevel(input.actorUserId, MANAGE_LEVEL);
    const limit = normalizeLimit(input.limit);
    const q = normalizeSearchQuery(input.q);

    const where: Prisma.UserWhereInput = {
      deleted_at: null,
      churchPosition: { deleted_at: null },
      ...(input.cursor !== undefined && input.cursor !== ''
        ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
        : {}),
      ...(q === null
        ? {}
        : {
            OR: [
              { name: { contains: q } },
              { nickname: { contains: q } },
              { email: { contains: q } },
              { phone_number: { contains: q } },
            ],
          }),
    };

    const rows = await this.prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
    });

    return buildCursorPage(
      rows.map(toSummary),
      limit,
      (item) => [item.id],
    );
  }

  async getUser(actorUserId: bigint, targetUserId: bigint): Promise<UserSummaryView> {
    await this.requireSelfOrManage(actorUserId, targetUserId);
    const user = await this.prisma.user.findFirst({
      where: { id: targetUserId, deleted_at: null, churchPosition: { deleted_at: null } },
      select: userSelect,
    });
    if (user === null) throw new NotFoundException('사용자를 찾을 수 없습니다.');
    return toSummary(user);
  }

  async listMemberships(
    actorUserId: bigint,
    targetUserId: bigint,
  ): Promise<{ items: UserMembershipView[] }> {
    await this.requireSelfOrManage(actorUserId, targetUserId);
    const user = await this.prisma.user.findFirst({
      where: { id: targetUserId, deleted_at: null },
      select: { id: true },
    });
    if (user === null) throw new NotFoundException('사용자를 찾을 수 없습니다.');

    const [praises, choirs, departments, others] = await Promise.all([
      this.prisma.praiseMember.findMany({
        where: { user_id: targetUserId, deleted_at: null, praise: { deleted_at: null } },
        select: {
          id: true,
          part: true,
          is_leader: true,
          praise: { select: { id: true, name: true } },
        },
      }),
      this.prisma.choirMember.findMany({
        where: { user_id: targetUserId, deleted_at: null, choir: { deleted_at: null } },
        select: {
          id: true,
          voice_part: true,
          is_leader: true,
          choir: { select: { id: true, name: true } },
        },
      }),
      this.prisma.departmentMember.findMany({
        where: { user_id: targetUserId, deleted_at: null, department: { deleted_at: null } },
        select: {
          id: true,
          role: true,
          is_leader: true,
          department: { select: { id: true, name: true } },
        },
      }),
      this.prisma.otherMember.findMany({
        where: { user_id: targetUserId, deleted_at: null, other: { deleted_at: null } },
        select: {
          id: true,
          role: true,
          is_leader: true,
          other: { select: { id: true, name: true } },
        },
      }),
    ]);

    const items: UserMembershipView[] = [
      ...praises.map((row) => ({
        kind: 'praise' as const,
        organization_id: row.praise.id.toString(),
        organization_name: row.praise.name,
        member_id: row.id.toString(),
        role_or_part: row.part,
        is_leader: row.is_leader,
      })),
      ...choirs.map((row) => ({
        kind: 'choir' as const,
        organization_id: row.choir.id.toString(),
        organization_name: row.choir.name,
        member_id: row.id.toString(),
        role_or_part: row.voice_part,
        is_leader: row.is_leader,
      })),
      ...departments.map((row) => ({
        kind: 'department' as const,
        organization_id: row.department.id.toString(),
        organization_name: row.department.name,
        member_id: row.id.toString(),
        role_or_part: row.role,
        is_leader: row.is_leader,
      })),
      ...others.map((row) => ({
        kind: 'other' as const,
        organization_id: row.other.id.toString(),
        organization_name: row.other.name,
        member_id: row.id.toString(),
        role_or_part: row.role,
        is_leader: row.is_leader,
      })),
    ];

    return { items };
  }

  async requireSelfOrManage(actorUserId: bigint, targetUserId: bigint): Promise<void> {
    if (actorUserId === targetUserId) return;
    const position = await this.positionLevelService.currentPosition(actorUserId);
    if (position === null || position.authorityLevel < MANAGE_LEVEL) {
      throw new ForbiddenException('사용자 정보에 접근할 권한이 없습니다.');
    }
  }
}

function toSummary(user: {
  id: bigint;
  name: string;
  nickname: string | null;
  email: string | null;
  phone_number: string | null;
  churchPosition: {
    id: bigint;
    code: string;
    name: string;
    authority_level: number;
    deleted_at: Date | null;
  };
}): UserSummaryView {
  return {
    id: user.id.toString(),
    name: user.name,
    nickname: user.nickname,
    email: user.email,
    phone: user.phone_number,
    position: {
      id: user.churchPosition.id.toString(),
      code: user.churchPosition.code,
      name: user.churchPosition.name,
      authority_level: user.churchPosition.authority_level,
    },
  };
}

function normalizeSearchQuery(raw: string | undefined): string | null {
  if (raw === undefined || raw === '') return null;
  const q = raw.trim();
  if (q.length === 0 || Array.from(q).length > 100) {
    throw new BadRequestException({
      code: 'INVALID_REQUEST',
      message: '검색어 q는 1~100자여야 합니다.',
      details: {},
    });
  }
  return q;
}
