import { Injectable, NotFoundException } from '@nestjs/common';
import { ChoirVoicePart, PermissionScopeType, TeamType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';
import {
  globalPermissionScope,
  PermissionGrantService,
} from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import {
  WORSHIP_READ_POSITION_LEVEL,
  type WorshipOrgKind,
} from '../access/worship-org-access';

export interface WorshipOrganizationView {
  id: string;
  team_id: string;
  name: string;
  description: string | null;
}

export interface PraiseMemberView {
  id: string;
  user_id: string;
  part: string | null;
  is_leader: boolean;
  joined_at: string | null;
}

export interface ChoirMemberView {
  id: string;
  user_id: string;
  voice_part: ChoirVoicePart;
  is_conductor: boolean;
  is_accompanist: boolean;
  is_leader: boolean;
  joined_at: string | null;
}

@Injectable()
export class WorshipOrganizationQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  listPraises(input: {
    actorUserId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<WorshipOrganizationView>> {
    return this.listOrganizations('praise', input);
  }

  listChoirs(input: {
    actorUserId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<WorshipOrganizationView>> {
    return this.listOrganizations('choir', input);
  }

  async getPraise(organizationId: bigint): Promise<WorshipOrganizationView> {
    const row = await this.prisma.praise.findFirst({
      where: {
        id: organizationId,
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.PRAISE },
      },
      select: organizationSelect,
    });
    if (row === null) throw new NotFoundException('찬양팀을 찾을 수 없습니다.');
    return toOrganizationView(row);
  }

  async getChoir(organizationId: bigint): Promise<WorshipOrganizationView> {
    const row = await this.prisma.choir.findFirst({
      where: {
        id: organizationId,
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.CHOIR },
      },
      select: organizationSelect,
    });
    if (row === null) throw new NotFoundException('성가대를 찾을 수 없습니다.');
    return toOrganizationView(row);
  }

  async listPraiseMembers(input: {
    praiseId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<PraiseMemberView>> {
    await this.getPraise(input.praiseId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.praiseMember.findMany({
      where: {
        praise_id: input.praiseId,
        deleted_at: null,
        ...idCursorWhere(input.cursor),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: {
        id: true,
        user_id: true,
        part: true,
        is_leader: true,
        joined_at: true,
      },
    });
    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        user_id: row.user_id.toString(),
        part: row.part,
        is_leader: row.is_leader,
        joined_at: row.joined_at?.toISOString() ?? null,
      })),
      limit,
      (item) => [item.id],
    );
  }

  async getPraiseMember(
    praiseId: bigint,
    membershipId: bigint,
  ): Promise<PraiseMemberView> {
    await this.getPraise(praiseId);
    const row = await this.prisma.praiseMember.findFirst({
      where: { id: membershipId, praise_id: praiseId, deleted_at: null },
      select: {
        id: true,
        user_id: true,
        part: true,
        is_leader: true,
        joined_at: true,
      },
    });
    if (row === null) throw new NotFoundException('구성원을 찾을 수 없습니다.');
    return {
      id: row.id.toString(),
      user_id: row.user_id.toString(),
      part: row.part,
      is_leader: row.is_leader,
      joined_at: row.joined_at?.toISOString() ?? null,
    };
  }

  async listChoirMembers(input: {
    choirId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<ChoirMemberView>> {
    await this.getChoir(input.choirId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.choirMember.findMany({
      where: {
        choir_id: input.choirId,
        deleted_at: null,
        ...idCursorWhere(input.cursor),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: {
        id: true,
        user_id: true,
        voice_part: true,
        is_conductor: true,
        is_accompanist: true,
        is_leader: true,
        joined_at: true,
      },
    });
    return buildCursorPage(
      rows.map((row) => ({
        id: row.id.toString(),
        user_id: row.user_id.toString(),
        voice_part: row.voice_part,
        is_conductor: row.is_conductor,
        is_accompanist: row.is_accompanist,
        is_leader: row.is_leader,
        joined_at: row.joined_at?.toISOString() ?? null,
      })),
      limit,
      (item) => [item.id],
    );
  }

  async getChoirMember(
    choirId: bigint,
    membershipId: bigint,
  ): Promise<ChoirMemberView> {
    await this.getChoir(choirId);
    const row = await this.prisma.choirMember.findFirst({
      where: { id: membershipId, choir_id: choirId, deleted_at: null },
      select: {
        id: true,
        user_id: true,
        voice_part: true,
        is_conductor: true,
        is_accompanist: true,
        is_leader: true,
        joined_at: true,
      },
    });
    if (row === null) throw new NotFoundException('구성원을 찾을 수 없습니다.');
    return {
      id: row.id.toString(),
      user_id: row.user_id.toString(),
      voice_part: row.voice_part,
      is_conductor: row.is_conductor,
      is_accompanist: row.is_accompanist,
      is_leader: row.is_leader,
      joined_at: row.joined_at?.toISOString() ?? null,
    };
  }

  private async listOrganizations(
    kind: WorshipOrgKind,
    input: { actorUserId: bigint; cursor?: string; limit?: unknown },
  ): Promise<CursorPage<WorshipOrganizationView>> {
    const limit = normalizeLimit(input.limit);
    const accessFilter = await this.accessibleOrganizationFilter(input.actorUserId, kind);
    const cursor = idCursorWhere(input.cursor);
    const rows =
      kind === 'praise'
        ? await this.prisma.praise.findMany({
            where: {
              deleted_at: null,
              team: { deleted_at: null, team_type: TeamType.PRAISE },
              ...accessFilter,
              ...cursor,
            },
            orderBy: { id: 'desc' },
            take: cursorTake(limit),
            select: organizationSelect,
          })
        : await this.prisma.choir.findMany({
            where: {
              deleted_at: null,
              team: { deleted_at: null, team_type: TeamType.CHOIR },
              ...accessFilter,
              ...cursor,
            },
            orderBy: { id: 'desc' },
            take: cursorTake(limit),
            select: organizationSelect,
          });
    return buildCursorPage(
      rows.map(toOrganizationView),
      limit,
      (item) => [item.id],
    );
  }

  private async accessibleOrganizationFilter(
    actorUserId: bigint,
    kind: WorshipOrgKind,
  ): Promise<{ id?: { in: bigint[] } }> {
    const position = await this.positionLevelService.currentPosition(actorUserId);
    if (position !== null && position.authorityLevel >= WORSHIP_READ_POSITION_LEVEL) {
      return {};
    }

    const [hasGlobalOrg, hasGlobalMedia] = await Promise.all([
      this.permissionGrantService.hasOrganizationCreationGrant(actorUserId),
      this.permissionGrantService.hasGrant(actorUserId, 'MEDIA_VIEW', globalPermissionScope()),
    ]);
    if (hasGlobalOrg || hasGlobalMedia) return {};

    const scopeType =
      kind === 'praise' ? PermissionScopeType.PRAISE : PermissionScopeType.CHOIR;
    const [grants, memberships] = await Promise.all([
      this.prisma.userPermissionGrant.findMany({
        where: {
          grantee_user_id: actorUserId,
          deleted_at: null,
          permission_code: { in: ['ORG_MANAGE', 'MEDIA_VIEW'] },
          scope_type: scopeType,
          scope_id: { not: null },
        },
        select: { scope_id: true },
      }),
      kind === 'praise'
        ? this.prisma.praiseMember.findMany({
            where: { user_id: actorUserId, deleted_at: null },
            select: { praise_id: true },
          })
        : this.prisma.choirMember.findMany({
            where: { user_id: actorUserId, deleted_at: null },
            select: { choir_id: true },
          }),
    ]);

    const ids = new Set<bigint>();
    for (const grant of grants) {
      if (grant.scope_id !== null) ids.add(grant.scope_id);
    }
    for (const membership of memberships) {
      if ('praise_id' in membership) ids.add(membership.praise_id);
      else ids.add(membership.choir_id);
    }
    return { id: { in: [...ids] } };
  }
}

const organizationSelect = {
  id: true,
  team_id: true,
  name: true,
  description: true,
} as const;

function toOrganizationView(row: {
  id: bigint;
  team_id: bigint;
  name: string;
  description: string | null;
}): WorshipOrganizationView {
  return {
    id: row.id.toString(),
    team_id: row.team_id.toString(),
    name: row.name,
    description: row.description,
  };
}

function idCursorWhere(cursor: string | undefined): { id?: { lt: bigint } } {
  if (cursor === undefined || cursor === '') return {};
  const [id] = decodeCursor(cursor, 1);
  return { id: { lt: BigInt(id) } };
}
