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

/** 목록 범위. 보관된 사용자를 찾을 길이 없으면 복원 라우트가 도달 불가능해진다. */
export type UserScope = 'ACTIVE' | 'DELETED' | 'ALL';

export interface UserSummaryView {
  id: string;
  name: string;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  /** 보관 여부. 이게 없으면 ALL로 받아도 어느 쪽인지 화면이 모른다. */
  deleted_at: string | null;
  position: {
    id: string;
    code: string;
    name: string;
    authority_level: number;
  };
}

export interface UserMembershipView {
  kind: 'worship' | 'department' | 'other';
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
  deleted_at: true,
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
    scope?: UserScope;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<UserSummaryView>> {
    await this.positionLevelService.requireLevel(input.actorUserId, MANAGE_LEVEL);
    const limit = normalizeLimit(input.limit);
    const q = normalizeSearchQuery(input.q);
    const scope = input.scope ?? 'ACTIVE';

    const where: Prisma.UserWhereInput = {
      /*
       * 보관된 사용자를 요청할 길이 없으면 `POST /users/{id}/restore`가 도달
       * 불가능해진다 — 복원 버튼은 있는데 복원할 대상을 못 고른다.
       */
      ...(scope === 'ALL' ? {} : { deleted_at: scope === 'DELETED' ? { not: null } : null }),
      /*
       * 직책 보관 여부로 사용자를 거르지 않는다. 전에는 `churchPosition: { deleted_at: null }`이
       * 걸려 있어서 **직책 하나를 보관하면 그 직책을 가진 성도가 목록에서 통째로 사라졌다.**
       * 사용자의 사용 여부는 사용자의 `deleted_at`으로만 판단한다(아키텍처결정).
       */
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
      // 보관된 사용자도 상세로 열 수 있어야 복원 화면이 성립한다.
      where: { id: targetUserId },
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

    const [worshipTeams, departments, others] = await Promise.all([
      this.prisma.worshipTeamMember.findMany({
        where: { user_id: targetUserId, deleted_at: null, worshipTeam: { deleted_at: null } },
        select: {
          id: true,
          is_leader: true,
          worshipTeam: { select: { id: true, name: true } },
          defaultSessionRole: { select: { name: true } },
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
      ...worshipTeams.map((row) => ({
        kind: 'worship' as const,
        organization_id: row.worshipTeam.id.toString(),
        organization_name: row.worshipTeam.name,
        member_id: row.id.toString(),
        role_or_part: row.defaultSessionRole?.name ?? null,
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
  deleted_at: Date | null;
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
    deleted_at: user.deleted_at === null ? null : user.deleted_at.toISOString(),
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
