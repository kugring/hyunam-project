import { Injectable } from '@nestjs/common';
import {
  DepartmentCategory,
  PermissionScopeType,
  Prisma,
  TeamType,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  TeamOrganizationConflictError,
  TeamOrganizationForbiddenError,
  TeamOrganizationInputError,
  TeamOrganizationInvariantError,
  TeamOrganizationNotFoundError,
} from './team-organization.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;
const TEAM_TYPE_SET = new Set<TeamType>(Object.values(TeamType));

const SCOPE_BY_TEAM_TYPE: Record<TeamType, PermissionScopeType> = {
  [TeamType.PRAISE]: PermissionScopeType.PRAISE,
  [TeamType.CHOIR]: PermissionScopeType.CHOIR,
  [TeamType.DEPARTMENT]: PermissionScopeType.DEPARTMENT,
  [TeamType.OTHER]: PermissionScopeType.OTHER,
};

interface CommonCreateOrganizationInput {
  actorUserId: bigint;
  name: string;
  description?: string | null;
}

export type CreateOrganizationInput =
  | (CommonCreateOrganizationInput & { type: typeof TeamType.PRAISE })
  | (CommonCreateOrganizationInput & { type: typeof TeamType.CHOIR })
  | (CommonCreateOrganizationInput & {
      type: typeof TeamType.DEPARTMENT;
      category: DepartmentCategory;
      contact?: string | null;
      sortOrder: number;
    })
  | (CommonCreateOrganizationInput & { type: typeof TeamType.OTHER });

interface CommonUpdateOrganizationInput {
  actorUserId: bigint;
  organizationId: bigint;
  name?: string;
  description?: string | null;
}

export type UpdateOrganizationInput =
  | (CommonUpdateOrganizationInput & { type: typeof TeamType.PRAISE })
  | (CommonUpdateOrganizationInput & { type: typeof TeamType.CHOIR })
  | (CommonUpdateOrganizationInput & {
      type: typeof TeamType.DEPARTMENT;
      category?: DepartmentCategory;
      contact?: string | null;
      sortOrder?: number;
    })
  | (CommonUpdateOrganizationInput & { type: typeof TeamType.OTHER });

export interface OrganizationIdentityInput {
  actorUserId: bigint;
  organizationId: bigint;
  type: TeamType;
}

export interface OrganizationIdentity {
  teamId: bigint;
  organizationId: bigint;
  type: TeamType;
}

export interface TeamOrganizationIntegrity {
  teamId: bigint;
  type: TeamType;
  activeSpecializationCount: number;
}

interface OrganizationRecord {
  id: bigint;
  team_id: bigint;
  team: { id: bigint; team_type: TeamType; deleted_at: Date | null };
}

@Injectable()
export class TeamOrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    input: CreateOrganizationInput,
  ): Promise<OrganizationIdentity> {
    const normalized = this.normalizeCreateInput(input);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await this.requireOrganizationGrant(
            transaction,
            input.actorUserId,
            PermissionScopeType.GLOBAL,
            null,
          );
          const team = await transaction.team.create({
            data: { team_type: input.type },
            select: { id: true },
          });
          const organization = await this.createSpecialization(
            transaction,
            team.id,
            normalized,
          );
          return {
            teamId: team.id,
            organizationId: organization.id,
            type: input.type,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async update(input: UpdateOrganizationInput): Promise<void> {
    this.validateIdentity(input);
    const data = this.normalizeUpdateData(input);
    if (Object.keys(data).length === 0) {
      throw new TeamOrganizationInputError('수정할 조직 필드가 없습니다.');
    }
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          const organization = await this.requireOrganization(
            transaction,
            input.type,
            input.organizationId,
            true,
          );
          await this.requireOrganizationGrant(
            transaction,
            input.actorUserId,
            SCOPE_BY_TEAM_TYPE[input.type],
            input.organizationId,
          );
          const updated = await this.updateSpecialization(
            transaction,
            input.type,
            input.organizationId,
            data,
          );
          if (updated !== 1 || organization.team.deleted_at !== null) {
            throw new TeamOrganizationConflictError('조직 수정 경쟁이 발생했습니다.');
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  delete(input: OrganizationIdentityInput, now = new Date()): Promise<void> {
    return this.changeDeletedState(input, now, true);
  }

  restore(input: OrganizationIdentityInput): Promise<void> {
    return this.changeDeletedState(input, new Date(), false);
  }

  async verifyActiveTeam(teamId: bigint): Promise<TeamOrganizationIntegrity> {
    this.validateId(teamId, 'teamId');
    return this.prisma.$transaction(
      async (transaction) => {
        const team = await transaction.team.findFirst({
          where: { id: teamId, deleted_at: null },
          select: { id: true, team_type: true },
        });
        if (team === null) {
          throw new TeamOrganizationNotFoundError('활성 Team을 찾을 수 없습니다.');
        }
        const counts = await this.activeSpecializationCounts(transaction, team.id);
        const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
        if (total !== 1 || counts[team.team_type] !== 1) {
          throw new TeamOrganizationInvariantError(
            'Team의 활성 특화 조직이 정확히 하나이고 team_type과 일치해야 합니다.',
          );
        }
        return { teamId: team.id, type: team.team_type, activeSpecializationCount: total };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async changeDeletedState(
    input: OrganizationIdentityInput,
    now: Date,
    deleting: boolean,
  ): Promise<void> {
    this.validateIdentity(input);
    if (Number.isNaN(now.getTime())) {
      throw new TeamOrganizationInputError('삭제 시각이 유효하지 않습니다.');
    }
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          const organization = await this.requireOrganization(
            transaction,
            input.type,
            input.organizationId,
            deleting,
          );
          await this.requireOrganizationGrant(
            transaction,
            input.actorUserId,
            SCOPE_BY_TEAM_TYPE[input.type],
            input.organizationId,
          );
          if (deleting) {
            const organizationCount = await this.setSpecializationDeletedAt(
              transaction,
              input.type,
              input.organizationId,
              null,
              now,
            );
            const team = await transaction.team.updateMany({
              where: {
                id: organization.team_id,
                team_type: input.type,
                deleted_at: null,
              },
              data: { deleted_at: now },
            });
            if (organizationCount !== 1 || team.count !== 1) {
              throw new TeamOrganizationConflictError('조직 삭제 경쟁이 발생했습니다.');
            }
            return;
          }

          const counts = await this.activeSpecializationCounts(
            transaction,
            organization.team_id,
          );
          if (Object.values(counts).some((count) => count !== 0)) {
            throw new TeamOrganizationConflictError(
              '같은 Team에 이미 활성 특화 조직이 있습니다.',
            );
          }
          const team = await transaction.team.updateMany({
            where: {
              id: organization.team_id,
              team_type: input.type,
              deleted_at: { not: null },
            },
            data: { deleted_at: null },
          });
          const organizationCount = await this.setSpecializationDeletedAt(
            transaction,
            input.type,
            input.organizationId,
            { not: null },
            null,
          );
          if (team.count !== 1 || organizationCount !== 1) {
            throw new TeamOrganizationConflictError('조직 복원 경쟁이 발생했습니다.');
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  private async requireOrganizationGrant(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    scopeType: PermissionScopeType,
    scopeId: bigint | null,
  ): Promise<void> {
    const [actor, grant] = await Promise.all([
      transaction.user.findFirst({
        where: { id: actorUserId, deleted_at: null },
        select: { id: true },
      }),
      transaction.userPermissionGrant.findFirst({
        where: {
          grantee_user_id: actorUserId,
          permission_code: 'ORG_MANAGE',
          deleted_at: null,
          ...(scopeType === PermissionScopeType.GLOBAL
            ? { scope_type: PermissionScopeType.GLOBAL, scope_id: null }
            : {
                OR: [
                  { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
                  { scope_type: scopeType, scope_id: scopeId },
                ],
              }),
        },
        select: { id: true },
      }),
    ]);
    if (actor === null || grant === null) {
      throw new TeamOrganizationForbiddenError('활성 조직 관리 권한이 필요합니다.');
    }
  }

  private async requireOrganization(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
    active: boolean,
  ): Promise<OrganizationRecord> {
    const organization = await this.findOrganization(
      transaction,
      type,
      organizationId,
      active,
    );
    if (organization === null) {
      throw new TeamOrganizationNotFoundError(
        active ? '활성 조직을 찾을 수 없습니다.' : '삭제된 조직을 찾을 수 없습니다.',
      );
    }
    if (
      organization.team.team_type !== type ||
      (active
        ? organization.team.deleted_at !== null
        : organization.team.deleted_at === null)
    ) {
      throw new TeamOrganizationInvariantError('Team과 특화 조직의 유형·삭제 상태가 어긋납니다.');
    }
    return organization;
  }

  private findOrganization(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
    active: boolean,
  ): Promise<OrganizationRecord | null> {
    const where = {
      id: organizationId,
      deleted_at: active ? null : { not: null },
    };
    const select = {
      id: true,
      team_id: true,
      team: { select: { id: true, team_type: true, deleted_at: true } },
    } as const;
    switch (type) {
      case TeamType.PRAISE:
        return transaction.praise.findFirst({ where, select });
      case TeamType.CHOIR:
        return transaction.choir.findFirst({ where, select });
      case TeamType.DEPARTMENT:
        return transaction.department.findFirst({ where, select });
      case TeamType.OTHER:
        return transaction.other.findFirst({ where, select });
      default:
        throw new TeamOrganizationInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private createSpecialization(
    transaction: Prisma.TransactionClient,
    teamId: bigint,
    input: CreateOrganizationInput,
  ): Promise<{ id: bigint }> {
    const common = {
      team_id: teamId,
      name: input.name,
      description: input.description ?? null,
    };
    switch (input.type) {
      case TeamType.PRAISE:
        return transaction.praise.create({ data: common, select: { id: true } });
      case TeamType.CHOIR:
        return transaction.choir.create({ data: common, select: { id: true } });
      case TeamType.DEPARTMENT:
        return transaction.department.create({
          data: {
            ...common,
            category: input.category,
            contact: input.contact ?? null,
            sort_order: input.sortOrder,
          },
          select: { id: true },
        });
      case TeamType.OTHER:
        return transaction.other.create({ data: common, select: { id: true } });
    }
  }

  private updateSpecialization(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
    data: Record<string, unknown>,
  ): Promise<number> {
    const args = { where: { id: organizationId, deleted_at: null }, data };
    switch (type) {
      case TeamType.PRAISE:
        return transaction.praise.updateMany(args).then((result) => result.count);
      case TeamType.CHOIR:
        return transaction.choir.updateMany(args).then((result) => result.count);
      case TeamType.DEPARTMENT:
        return transaction.department.updateMany(args).then((result) => result.count);
      case TeamType.OTHER:
        return transaction.other.updateMany(args).then((result) => result.count);
      default:
        throw new TeamOrganizationInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private setSpecializationDeletedAt(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
    expectedDeletedAt: null | { not: null },
    deletedAt: Date | null,
  ): Promise<number> {
    const args = {
      where: { id: organizationId, deleted_at: expectedDeletedAt },
      data: { deleted_at: deletedAt },
    };
    switch (type) {
      case TeamType.PRAISE:
        return transaction.praise.updateMany(args).then((result) => result.count);
      case TeamType.CHOIR:
        return transaction.choir.updateMany(args).then((result) => result.count);
      case TeamType.DEPARTMENT:
        return transaction.department.updateMany(args).then((result) => result.count);
      case TeamType.OTHER:
        return transaction.other.updateMany(args).then((result) => result.count);
      default:
        throw new TeamOrganizationInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private async activeSpecializationCounts(
    transaction: Prisma.TransactionClient,
    teamId: bigint,
  ): Promise<Record<TeamType, number>> {
    const where = { team_id: teamId, deleted_at: null };
    const [praise, choir, department, other] = await Promise.all([
      transaction.praise.count({ where }),
      transaction.choir.count({ where }),
      transaction.department.count({ where }),
      transaction.other.count({ where }),
    ]);
    return {
      [TeamType.PRAISE]: praise,
      [TeamType.CHOIR]: choir,
      [TeamType.DEPARTMENT]: department,
      [TeamType.OTHER]: other,
    };
  }

  private normalizeCreateInput(input: CreateOrganizationInput): CreateOrganizationInput {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateType(input.type);
    const common = {
      ...input,
      name: this.normalizeName(input.name),
      description: this.normalizeNullable(input.description),
    };
    if (input.type !== TeamType.DEPARTMENT) return common;
    this.validateDepartmentCategory(input.category);
    return {
      ...common,
      type: TeamType.DEPARTMENT,
      category: input.category,
      contact: this.normalizeNullable(input.contact, 200, '연락처'),
      sortOrder: this.normalizeSortOrder(input.sortOrder),
    };
  }

  private normalizeUpdateData(input: UpdateOrganizationInput): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    if (input.name !== undefined) data.name = this.normalizeName(input.name);
    if (input.description !== undefined) {
      data.description = this.normalizeNullable(input.description);
    }
    if (input.type === TeamType.DEPARTMENT) {
      if (input.category !== undefined) {
        this.validateDepartmentCategory(input.category);
        data.category = input.category;
      }
      if (input.contact !== undefined) {
        data.contact = this.normalizeNullable(input.contact, 200, '연락처');
      }
      if (input.sortOrder !== undefined) {
        data.sort_order = this.normalizeSortOrder(input.sortOrder);
      }
    }
    return data;
  }

  private validateIdentity(input: OrganizationIdentityInput): void {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.organizationId, 'organizationId');
    this.validateType(input.type);
  }

  private validateId(id: bigint, name: string): void {
    if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new TeamOrganizationInputError(`${name}은 양의 signed BIGINT여야 합니다.`);
    }
  }

  private validateType(type: TeamType): void {
    if (!TEAM_TYPE_SET.has(type)) {
      throw new TeamOrganizationInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private normalizeName(name: string): string {
    const normalized = name.trim();
    if (normalized.length === 0 || normalized.length > 150) {
      throw new TeamOrganizationInputError('조직 이름은 1~150자여야 합니다.');
    }
    return normalized;
  }

  private normalizeNullable(
    value: string | null | undefined,
    maxLength?: number,
    label = '문자열',
  ): string | null {
    if (value === undefined || value === null) return null;
    const normalized = value.trim();
    if (normalized.length === 0) return null;
    if (maxLength !== undefined && normalized.length > maxLength) {
      throw new TeamOrganizationInputError(`${label}은 ${maxLength}자 이하여야 합니다.`);
    }
    return normalized;
  }

  private normalizeSortOrder(value: number): number {
    if (!Number.isInteger(value) || value < INT32_MIN || value > INT32_MAX) {
      throw new TeamOrganizationInputError('sortOrder는 signed 32-bit 정수여야 합니다.');
    }
    return value;
  }

  private validateDepartmentCategory(category: DepartmentCategory): void {
    if (!Object.values(DepartmentCategory).includes(category)) {
      throw new TeamOrganizationInputError('지원하지 않는 Department category입니다.');
    }
  }

  private rethrowMutationError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new TeamOrganizationConflictError('활성 조직 고유성 충돌이 발생했습니다.');
    }
    throw error;
  }
}
