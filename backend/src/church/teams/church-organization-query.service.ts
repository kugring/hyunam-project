import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DepartmentCategory,
  PermissionScopeType,
  type Prisma,
  TeamType,
} from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';
import { PermissionGrantService } from '@/identity/auth';

export interface DepartmentView {
  id: string;
  team_id: string;
  name: string;
  category: DepartmentCategory;
  description: string | null;
  contact: string | null;
  sort_order: number;
}

export interface OtherView {
  id: string;
  team_id: string;
  name: string;
  description: string | null;
}

export interface OrganizationMemberView {
  id: string;
  user_id: string;
  role: string | null;
  is_leader: boolean;
}

@Injectable()
export class ChurchOrganizationQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async listDepartments(input: {
    actorUserId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<DepartmentView>> {
    const limit = normalizeLimit(input.limit);
    const accessFilter = await this.accessibleOrganizationFilter(
      input.actorUserId,
      PermissionScopeType.DEPARTMENT,
      'department',
    );
    const rows = await this.prisma.department.findMany({
      where: {
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.DEPARTMENT },
        ...accessFilter,
        ...departmentCursorWhere(input.cursor),
      },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      take: cursorTake(limit),
      select: departmentSelect,
    });
    return buildCursorPage(
      rows.map(toDepartmentView),
      limit,
      (item) => [String(item.sort_order), item.id],
    );
  }

  async getDepartment(actorUserId: bigint, departmentId: bigint): Promise<DepartmentView> {
    const row = await this.prisma.department.findFirst({
      where: {
        id: departmentId,
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.DEPARTMENT },
      },
      select: departmentSelect,
    });
    if (row === null) throw new NotFoundException('부서를 찾을 수 없습니다.');
    await this.requireOrganizationAccess(
      actorUserId,
      PermissionScopeType.DEPARTMENT,
      departmentId,
      'department',
    );
    return toDepartmentView(row);
  }

  async listDepartmentMembers(input: {
    actorUserId: bigint;
    departmentId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<OrganizationMemberView>> {
    await this.getDepartment(input.actorUserId, input.departmentId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.departmentMember.findMany({
      where: {
        department_id: input.departmentId,
        deleted_at: null,
        ...memberCursorWhere(input.cursor),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: memberSelect,
    });
    return buildCursorPage(
      rows.map(toMemberView),
      limit,
      (item) => [item.id],
    );
  }

  async getDepartmentMember(
    actorUserId: bigint,
    departmentId: bigint,
    membershipId: bigint,
  ): Promise<OrganizationMemberView> {
    await this.getDepartment(actorUserId, departmentId);
    const row = await this.prisma.departmentMember.findFirst({
      where: {
        id: membershipId,
        department_id: departmentId,
        deleted_at: null,
      },
      select: memberSelect,
    });
    if (row === null) throw new NotFoundException('구성원을 찾을 수 없습니다.');
    return toMemberView(row);
  }

  async listOthers(input: {
    actorUserId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<OtherView>> {
    const limit = normalizeLimit(input.limit);
    const accessFilter = await this.accessibleOrganizationFilter(
      input.actorUserId,
      PermissionScopeType.OTHER,
      'other',
    );
    const rows = await this.prisma.other.findMany({
      where: {
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.OTHER },
        ...accessFilter,
        ...otherCursorWhere(input.cursor),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: otherSelect,
    });
    return buildCursorPage(
      rows.map(toOtherView),
      limit,
      (item) => [item.id],
    );
  }

  async getOther(actorUserId: bigint, otherId: bigint): Promise<OtherView> {
    const row = await this.prisma.other.findFirst({
      where: {
        id: otherId,
        deleted_at: null,
        team: { deleted_at: null, team_type: TeamType.OTHER },
      },
      select: otherSelect,
    });
    if (row === null) throw new NotFoundException('기타 조직을 찾을 수 없습니다.');
    await this.requireOrganizationAccess(
      actorUserId,
      PermissionScopeType.OTHER,
      otherId,
      'other',
    );
    return toOtherView(row);
  }

  async listOtherMembers(input: {
    actorUserId: bigint;
    otherId: bigint;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<OrganizationMemberView>> {
    await this.getOther(input.actorUserId, input.otherId);
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.otherMember.findMany({
      where: {
        other_id: input.otherId,
        deleted_at: null,
        ...memberCursorWhere(input.cursor),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: memberSelect,
    });
    return buildCursorPage(
      rows.map(toMemberView),
      limit,
      (item) => [item.id],
    );
  }

  async getOtherMember(
    actorUserId: bigint,
    otherId: bigint,
    membershipId: bigint,
  ): Promise<OrganizationMemberView> {
    await this.getOther(actorUserId, otherId);
    const row = await this.prisma.otherMember.findFirst({
      where: {
        id: membershipId,
        other_id: otherId,
        deleted_at: null,
      },
      select: memberSelect,
    });
    if (row === null) throw new NotFoundException('구성원을 찾을 수 없습니다.');
    return toMemberView(row);
  }

  private async requireOrganizationAccess(
    actorUserId: bigint,
    scopeType: typeof PermissionScopeType.DEPARTMENT | typeof PermissionScopeType.OTHER,
    organizationId: bigint,
    kind: 'department' | 'other',
  ): Promise<void> {
    if (
      await this.permissionGrantService.hasOrganizationManagementGrant(
        actorUserId,
        scopeType,
        organizationId,
      )
    ) {
      return;
    }
    const isMember =
      kind === 'department'
        ? (await this.prisma.departmentMember.findFirst({
            where: {
              department_id: organizationId,
              user_id: actorUserId,
              deleted_at: null,
            },
            select: { id: true },
          })) !== null
        : (await this.prisma.otherMember.findFirst({
            where: {
              other_id: organizationId,
              user_id: actorUserId,
              deleted_at: null,
            },
            select: { id: true },
          })) !== null;
    if (!isMember) {
      throw new ForbiddenException('해당 조직에 접근할 권한이 없습니다.');
    }
  }

  private async accessibleOrganizationFilter(
    actorUserId: bigint,
    scopeType: typeof PermissionScopeType.DEPARTMENT | typeof PermissionScopeType.OTHER,
    kind: 'department' | 'other',
  ): Promise<{ id?: { in: bigint[] } }> {
    if (await this.permissionGrantService.hasOrganizationCreationGrant(actorUserId)) {
      return {};
    }

    const [grants, memberships] = await Promise.all([
      this.prisma.userPermissionGrant.findMany({
        where: {
          grantee_user_id: actorUserId,
          permission_code: 'ORG_MANAGE',
          deleted_at: null,
          scope_type: scopeType,
          scope_id: { not: null },
        },
        select: { scope_id: true },
      }),
      kind === 'department'
        ? this.prisma.departmentMember.findMany({
            where: { user_id: actorUserId, deleted_at: null },
            select: { department_id: true },
          })
        : this.prisma.otherMember.findMany({
            where: { user_id: actorUserId, deleted_at: null },
            select: { other_id: true },
          }),
    ]);

    const ids = new Set<bigint>();
    for (const grant of grants) {
      if (grant.scope_id !== null) ids.add(grant.scope_id);
    }
    for (const membership of memberships) {
      if ('department_id' in membership) ids.add(membership.department_id);
      else ids.add(membership.other_id);
    }
    return { id: { in: [...ids] } };
  }
}

const departmentSelect = {
  id: true,
  team_id: true,
  name: true,
  category: true,
  description: true,
  contact: true,
  sort_order: true,
} as const;

const otherSelect = {
  id: true,
  team_id: true,
  name: true,
  description: true,
} as const;

const memberSelect = {
  id: true,
  user_id: true,
  role: true,
  is_leader: true,
} as const;

function toDepartmentView(row: {
  id: bigint;
  team_id: bigint;
  name: string;
  category: DepartmentCategory;
  description: string | null;
  contact: string | null;
  sort_order: number;
}): DepartmentView {
  return {
    id: row.id.toString(),
    team_id: row.team_id.toString(),
    name: row.name,
    category: row.category,
    description: row.description,
    contact: row.contact,
    sort_order: row.sort_order,
  };
}

function toOtherView(row: {
  id: bigint;
  team_id: bigint;
  name: string;
  description: string | null;
}): OtherView {
  return {
    id: row.id.toString(),
    team_id: row.team_id.toString(),
    name: row.name,
    description: row.description,
  };
}

function toMemberView(row: {
  id: bigint;
  user_id: bigint;
  role: string | null;
  is_leader: boolean;
}): OrganizationMemberView {
  return {
    id: row.id.toString(),
    user_id: row.user_id.toString(),
    role: row.role,
    is_leader: row.is_leader,
  };
}

function departmentCursorWhere(cursor: string | undefined): Prisma.DepartmentWhereInput {
  if (cursor === undefined || cursor === '') return {};
  const [sortOrderRaw, id] = decodeCursor(cursor, 2);
  if (!/^-?\d+$/.test(sortOrderRaw)) {
    throw new BadRequestException({
      code: 'INVALID_CURSOR',
      message: '커서를 확인해 주세요.',
      details: {},
    });
  }
  const sortOrder = Number(sortOrderRaw);
  const cursorId = BigInt(id);
  return {
    OR: [
      { sort_order: { gt: sortOrder } },
      { sort_order: sortOrder, id: { gt: cursorId } },
    ],
  };
}

function otherCursorWhere(cursor: string | undefined): Prisma.OtherWhereInput {
  if (cursor === undefined || cursor === '') return {};
  const [id] = decodeCursor(cursor, 1);
  return { id: { lt: BigInt(id) } };
}

function memberCursorWhere(cursor: string | undefined): { id?: { lt: bigint } } {
  if (cursor === undefined || cursor === '') return {};
  const [id] = decodeCursor(cursor, 1);
  return { id: { lt: BigInt(id) } };
}
