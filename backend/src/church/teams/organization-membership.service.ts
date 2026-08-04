import { Injectable } from '@nestjs/common';
import {
  ChoirVoicePart,
  PermissionGrantSource,
  PermissionScopeType,
  Prisma,
  TeamType,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  OrganizationMembershipConflictError,
  OrganizationMembershipForbiddenError,
  OrganizationMembershipInputError,
  OrganizationMembershipInvariantError,
  OrganizationMembershipNotFoundError,
} from './organization-membership.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const TEAM_TYPE_SET = new Set<TeamType>(Object.values(TeamType));
const CHOIR_VOICE_PART_SET = new Set<ChoirVoicePart>(Object.values(ChoirVoicePart));
const LEADER_GRANT_REASON = '조직 리더 자동 동기화';

const SCOPE_BY_TEAM_TYPE: Record<TeamType, PermissionScopeType> = {
  [TeamType.PRAISE]: PermissionScopeType.PRAISE,
  [TeamType.CHOIR]: PermissionScopeType.CHOIR,
  [TeamType.DEPARTMENT]: PermissionScopeType.DEPARTMENT,
  [TeamType.OTHER]: PermissionScopeType.OTHER,
};

interface CommonAddMembershipInput {
  actorUserId: bigint;
  organizationId: bigint;
  userId: bigint;
  isLeader?: boolean;
}

export type AddOrganizationMembershipInput =
  | (CommonAddMembershipInput & {
      type: typeof TeamType.PRAISE;
      part?: string | null;
      joinedAt?: Date | null;
    })
  | (CommonAddMembershipInput & {
      type: typeof TeamType.CHOIR;
      voicePart: ChoirVoicePart;
      isConductor?: boolean;
      isAccompanist?: boolean;
      joinedAt?: Date | null;
    })
  | (CommonAddMembershipInput & {
      type: typeof TeamType.DEPARTMENT;
      role?: string | null;
    })
  | (CommonAddMembershipInput & {
      type: typeof TeamType.OTHER;
      role?: string | null;
    });

export interface MembershipIdentityInput {
  actorUserId: bigint;
  organizationId: bigint;
  membershipId: bigint;
  type: TeamType;
}

export interface SetOrganizationLeaderInput extends MembershipIdentityInput {
  isLeader: boolean;
}

export interface OrganizationMembershipIdentity {
  membershipId: bigint;
  organizationId: bigint;
  userId: bigint;
  type: TeamType;
  isLeader: boolean;
}

interface OrganizationRecord {
  id: bigint;
  team: { id: bigint; team_type: TeamType; deleted_at: Date | null };
}

interface MembershipRecord {
  id: bigint;
  user_id: bigint;
  is_leader: boolean;
  deleted_at: Date | null;
}

interface LeaderGrantRecord {
  id: bigint;
  grantee_user_id: bigint;
  permission_code: string;
  scope_type: PermissionScopeType;
  scope_id: bigint | null;
  can_delegate: boolean;
  grant_source: PermissionGrantSource;
  granted_by_user_id: bigint;
}

@Injectable()
export class OrganizationMembershipService {
  constructor(private readonly prisma: PrismaService) {}

  async add(
    input: AddOrganizationMembershipInput,
    now = new Date(),
  ): Promise<OrganizationMembershipIdentity> {
    const normalized = this.normalizeAddInput(input);
    this.validateNow(now);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await this.requireOrganization(transaction, input.type, input.organizationId);
          await Promise.all([
            this.requireOrganizationGrant(
              transaction,
              input.actorUserId,
              input.type,
              input.organizationId,
            ),
            this.requireActiveUser(transaction, input.userId),
          ]);
          const history = await this.findMembershipByUser(
            transaction,
            input.type,
            input.organizationId,
            input.userId,
          );
          if (history !== null) {
            throw new OrganizationMembershipConflictError(
              history.deleted_at === null
                ? '이미 활성 구성원입니다.'
                : '삭제 구성원은 복귀 경로를 사용해야 합니다.',
            );
          }
          if (normalized.isLeader && input.actorUserId === input.userId) {
            throw new OrganizationMembershipForbiddenError(
              '자기 자신을 새 리더로 지정할 수 없습니다.',
            );
          }
          const member = await this.createMembership(transaction, normalized);
          await this.syncLeaderGrant(
            transaction,
            input.actorUserId,
            input.userId,
            input.type,
            input.organizationId,
            normalized.isLeader,
            now,
          );
          return {
            membershipId: member.id,
            organizationId: input.organizationId,
            userId: input.userId,
            type: input.type,
            isLeader: normalized.isLeader,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async remove(input: MembershipIdentityInput, now = new Date()): Promise<void> {
    this.validateIdentity(input);
    this.validateNow(now);
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          await this.requireOrganization(transaction, input.type, input.organizationId);
          const member = await this.requireMembership(transaction, input, true);
          await Promise.all([
            this.requireOrganizationGrant(
              transaction,
              input.actorUserId,
              input.type,
              input.organizationId,
            ),
            this.requireActiveUser(transaction, member.user_id),
          ]);
          const updated = await this.setMembershipDeletedAt(
            transaction,
            input.type,
            input.membershipId,
            null,
            now,
          );
          if (updated !== 1) {
            throw new OrganizationMembershipConflictError('구성원 제외 경쟁이 발생했습니다.');
          }
          await this.syncLeaderGrant(
            transaction,
            input.actorUserId,
            member.user_id,
            input.type,
            input.organizationId,
            false,
            now,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async restore(input: MembershipIdentityInput, now = new Date()): Promise<void> {
    this.validateIdentity(input);
    this.validateNow(now);
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          await this.requireOrganization(transaction, input.type, input.organizationId);
          const member = await this.requireMembership(transaction, input, false);
          await Promise.all([
            this.requireOrganizationGrant(
              transaction,
              input.actorUserId,
              input.type,
              input.organizationId,
            ),
            this.requireActiveUser(transaction, member.user_id),
          ]);
          const activeDuplicate = await this.findActiveMembershipByUser(
            transaction,
            input.type,
            input.organizationId,
            member.user_id,
          );
          if (activeDuplicate !== null) {
            throw new OrganizationMembershipConflictError(
              '같은 조직에 활성 구성원 행이 이미 있습니다.',
            );
          }
          if (member.is_leader && input.actorUserId === member.user_id) {
            throw new OrganizationMembershipForbiddenError(
              '자기 자신을 리더 상태로 복귀시킬 수 없습니다.',
            );
          }
          const updated = await this.setMembershipDeletedAt(
            transaction,
            input.type,
            input.membershipId,
            { not: null },
            null,
          );
          if (updated !== 1) {
            throw new OrganizationMembershipConflictError('구성원 복귀 경쟁이 발생했습니다.');
          }
          await this.syncLeaderGrant(
            transaction,
            input.actorUserId,
            member.user_id,
            input.type,
            input.organizationId,
            member.is_leader,
            now,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  async setLeader(
    input: SetOrganizationLeaderInput,
    now = new Date(),
  ): Promise<void> {
    this.validateIdentity(input);
    this.validateNow(now);
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          await this.requireOrganization(transaction, input.type, input.organizationId);
          const member = await this.requireMembership(transaction, input, true);
          await Promise.all([
            this.requireOrganizationGrant(
              transaction,
              input.actorUserId,
              input.type,
              input.organizationId,
            ),
            this.requireActiveUser(transaction, member.user_id),
          ]);
          if (input.isLeader && input.actorUserId === member.user_id) {
            throw new OrganizationMembershipForbiddenError(
              '자기 자신을 새 리더로 지정할 수 없습니다.',
            );
          }
          if (member.is_leader !== input.isLeader) {
            const updated = await this.setMembershipLeader(
              transaction,
              input.type,
              input.membershipId,
              input.isLeader,
            );
            if (updated !== 1) {
              throw new OrganizationMembershipConflictError(
                '구성원 리더 변경 경쟁이 발생했습니다.',
              );
            }
          }
          await this.syncLeaderGrant(
            transaction,
            input.actorUserId,
            member.user_id,
            input.type,
            input.organizationId,
            input.isLeader,
            now,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.rethrowMutationError(error);
    }
  }

  private async syncLeaderGrant(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    granteeUserId: bigint,
    type: TeamType,
    organizationId: bigint,
    shouldExist: boolean,
    now: Date,
  ): Promise<void> {
    const scopeType = SCOPE_BY_TEAM_TYPE[type];
    const grant = await transaction.userPermissionGrant.findFirst({
      where: {
        grantee_user_id: granteeUserId,
        permission_code: 'ORG_MANAGE',
        scope_type: scopeType,
        scope_id: organizationId,
        grant_source: PermissionGrantSource.ORG_LEADER,
        deleted_at: null,
      },
      select: {
        id: true,
        grantee_user_id: true,
        permission_code: true,
        scope_type: true,
        scope_id: true,
        can_delegate: true,
        grant_source: true,
        granted_by_user_id: true,
      },
    });
    if (shouldExist) {
      if (grant !== null) return;
      const created = await transaction.userPermissionGrant.create({
        data: {
          grantee_user_id: granteeUserId,
          permission_code: 'ORG_MANAGE',
          scope_type: scopeType,
          scope_id: organizationId,
          can_delegate: false,
          grant_source: PermissionGrantSource.ORG_LEADER,
          granted_by_user_id: actorUserId,
          reason: LEADER_GRANT_REASON,
        },
        select: { id: true },
      });
      await transaction.auditLog.create({
        data: {
          actor_user_id: actorUserId,
          action: 'PERMISSION_GRANT_CREATED',
          target_type: 'USER_PERMISSION_GRANT',
          target_id: created.id,
          occurred_at: now,
          metadata: {
            granteeUserId: granteeUserId.toString(10),
            permissionCode: 'ORG_MANAGE',
            scopeType,
            scopeId: organizationId.toString(10),
            canDelegate: false,
            grantSource: PermissionGrantSource.ORG_LEADER,
            reason: LEADER_GRANT_REASON,
          },
        },
      });
      return;
    }
    if (grant === null) return;
    const revoked = await transaction.userPermissionGrant.updateMany({
      where: {
        id: grant.id,
        grant_source: PermissionGrantSource.ORG_LEADER,
        deleted_at: null,
      },
      data: { deleted_at: now, revoked_by_user_id: actorUserId },
    });
    if (revoked.count !== 1) {
      throw new OrganizationMembershipConflictError('리더 권한 회수 경쟁이 발생했습니다.');
    }
    await this.writeGrantRevokedAudit(transaction, actorUserId, grant, now);
  }

  private writeGrantRevokedAudit(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    grant: LeaderGrantRecord,
    now: Date,
  ): Promise<unknown> {
    return transaction.auditLog.create({
      data: {
        actor_user_id: actorUserId,
        action: 'PERMISSION_GRANT_REVOKED',
        target_type: 'USER_PERMISSION_GRANT',
        target_id: grant.id,
        occurred_at: now,
        metadata: {
          granteeUserId: grant.grantee_user_id.toString(10),
          permissionCode: grant.permission_code,
          scopeType: grant.scope_type,
          scopeId: grant.scope_id?.toString(10) ?? null,
          canDelegate: grant.can_delegate,
          grantSource: grant.grant_source,
          grantedByUserId: grant.granted_by_user_id.toString(10),
        },
      },
    });
  }

  private async requireOrganizationGrant(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    type: TeamType,
    organizationId: bigint,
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
          OR: [
            { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
            { scope_type: SCOPE_BY_TEAM_TYPE[type], scope_id: organizationId },
          ],
        },
        select: { id: true },
      }),
    ]);
    if (actor === null || grant === null) {
      throw new OrganizationMembershipForbiddenError('활성 조직 관리 권한이 필요합니다.');
    }
  }

  private async requireActiveUser(
    transaction: Prisma.TransactionClient,
    userId: bigint,
  ): Promise<void> {
    const user = await transaction.user.findFirst({
      where: { id: userId, deleted_at: null },
      select: { id: true },
    });
    if (user === null) {
      throw new OrganizationMembershipNotFoundError('활성 구성원 User를 찾을 수 없습니다.');
    }
  }

  private async requireOrganization(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
  ): Promise<OrganizationRecord> {
    const organization = await this.findOrganization(transaction, type, organizationId);
    if (organization === null) {
      throw new OrganizationMembershipNotFoundError('활성 조직을 찾을 수 없습니다.');
    }
    if (
      organization.team.team_type !== type ||
      organization.team.deleted_at !== null
    ) {
      throw new OrganizationMembershipInvariantError(
        'Team과 특화 조직의 유형·삭제 상태가 어긋납니다.',
      );
    }
    return organization;
  }

  private findOrganization(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
  ): Promise<OrganizationRecord | null> {
    const where = { id: organizationId, deleted_at: null };
    const select = {
      id: true,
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
        throw new OrganizationMembershipInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private requireMembership(
    transaction: Prisma.TransactionClient,
    input: MembershipIdentityInput,
    active: boolean,
  ): Promise<MembershipRecord> {
    return this.findMembership(transaction, input.type, input.organizationId, input.membershipId, active)
      .then((member) => {
        if (member === null) {
          throw new OrganizationMembershipNotFoundError(
            active ? '활성 구성원을 찾을 수 없습니다.' : '삭제 구성원을 찾을 수 없습니다.',
          );
        }
        return member;
      });
  }

  private findMembership(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
    membershipId: bigint,
    active: boolean,
  ): Promise<MembershipRecord | null> {
    const where = {
      id: membershipId,
      ...this.membershipOrganizationWhere(type, organizationId),
      deleted_at: active ? null : { not: null },
    };
    const select = { id: true, user_id: true, is_leader: true, deleted_at: true };
    return this.membershipFindFirst(transaction, type, { where, select });
  }

  private findMembershipByUser(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
    userId: bigint,
  ): Promise<{ id: bigint; deleted_at: Date | null } | null> {
    const where = {
      user_id: userId,
      ...this.membershipOrganizationWhere(type, organizationId),
    };
    return this.membershipFindFirst(transaction, type, {
      where,
      orderBy: { created_at: 'desc' },
      select: { id: true, deleted_at: true },
    });
  }

  private findActiveMembershipByUser(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    organizationId: bigint,
    userId: bigint,
  ): Promise<{ id: bigint } | null> {
    const where = {
      user_id: userId,
      ...this.membershipOrganizationWhere(type, organizationId),
      deleted_at: null,
    };
    return this.membershipFindFirst(transaction, type, {
      where,
      select: { id: true },
    });
  }

  private membershipFindFirst<T>(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    args: object,
  ): Promise<T | null> {
    switch (type) {
      case TeamType.PRAISE:
        return transaction.praiseMember.findFirst(args as never) as Promise<T | null>;
      case TeamType.CHOIR:
        return transaction.choirMember.findFirst(args as never) as Promise<T | null>;
      case TeamType.DEPARTMENT:
        return transaction.departmentMember.findFirst(args as never) as Promise<T | null>;
      case TeamType.OTHER:
        return transaction.otherMember.findFirst(args as never) as Promise<T | null>;
      default:
        throw new OrganizationMembershipInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private createMembership(
    transaction: Prisma.TransactionClient,
    input: AddOrganizationMembershipInput,
  ): Promise<{ id: bigint }> {
    switch (input.type) {
      case TeamType.PRAISE:
        return transaction.praiseMember.create({
          data: {
            praise_id: input.organizationId,
            user_id: input.userId,
            part: input.part ?? null,
            is_leader: input.isLeader ?? false,
            joined_at: input.joinedAt ?? null,
          },
          select: { id: true },
        });
      case TeamType.CHOIR:
        return transaction.choirMember.create({
          data: {
            choir_id: input.organizationId,
            user_id: input.userId,
            voice_part: input.voicePart,
            is_conductor: input.isConductor ?? false,
            is_accompanist: input.isAccompanist ?? false,
            is_leader: input.isLeader ?? false,
            joined_at: input.joinedAt ?? null,
          },
          select: { id: true },
        });
      case TeamType.DEPARTMENT:
        return transaction.departmentMember.create({
          data: {
            department_id: input.organizationId,
            user_id: input.userId,
            role: input.role ?? null,
            is_leader: input.isLeader ?? false,
          },
          select: { id: true },
        });
      case TeamType.OTHER:
        return transaction.otherMember.create({
          data: {
            other_id: input.organizationId,
            user_id: input.userId,
            role: input.role ?? null,
            is_leader: input.isLeader ?? false,
          },
          select: { id: true },
        });
    }
  }

  private setMembershipDeletedAt(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    membershipId: bigint,
    expected: null | { not: null },
    value: Date | null,
  ): Promise<number> {
    return this.membershipUpdateMany(transaction, type, {
      where: { id: membershipId, deleted_at: expected },
      data: { deleted_at: value },
    });
  }

  private setMembershipLeader(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    membershipId: bigint,
    isLeader: boolean,
  ): Promise<number> {
    return this.membershipUpdateMany(transaction, type, {
      where: { id: membershipId, deleted_at: null },
      data: { is_leader: isLeader },
    });
  }

  private membershipUpdateMany(
    transaction: Prisma.TransactionClient,
    type: TeamType,
    args: object,
  ): Promise<number> {
    switch (type) {
      case TeamType.PRAISE:
        return transaction.praiseMember.updateMany(args as never).then((result) => result.count);
      case TeamType.CHOIR:
        return transaction.choirMember.updateMany(args as never).then((result) => result.count);
      case TeamType.DEPARTMENT:
        return transaction.departmentMember
          .updateMany(args as never)
          .then((result) => result.count);
      case TeamType.OTHER:
        return transaction.otherMember.updateMany(args as never).then((result) => result.count);
      default:
        throw new OrganizationMembershipInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private membershipOrganizationWhere(
    type: TeamType,
    organizationId: bigint,
  ): Record<string, bigint> {
    switch (type) {
      case TeamType.PRAISE:
        return { praise_id: organizationId };
      case TeamType.CHOIR:
        return { choir_id: organizationId };
      case TeamType.DEPARTMENT:
        return { department_id: organizationId };
      case TeamType.OTHER:
        return { other_id: organizationId };
      default:
        throw new OrganizationMembershipInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private normalizeAddInput(
    input: AddOrganizationMembershipInput,
  ): AddOrganizationMembershipInput & { isLeader: boolean } {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.organizationId, 'organizationId');
    this.validateId(input.userId, 'userId');
    this.validateType(input.type);
    const common = { ...input, isLeader: input.isLeader ?? false };
    switch (input.type) {
      case TeamType.PRAISE:
        return {
          ...common,
          type: TeamType.PRAISE,
          part: this.normalizeNullable(input.part, 80, 'part'),
          joinedAt: this.normalizeDate(input.joinedAt),
        };
      case TeamType.CHOIR:
        if (!CHOIR_VOICE_PART_SET.has(input.voicePart)) {
          throw new OrganizationMembershipInputError('지원하지 않는 Choir voice part입니다.');
        }
        return {
          ...common,
          type: TeamType.CHOIR,
          voicePart: input.voicePart,
          isConductor: input.isConductor ?? false,
          isAccompanist: input.isAccompanist ?? false,
          joinedAt: this.normalizeDate(input.joinedAt),
        };
      case TeamType.DEPARTMENT:
        return {
          ...common,
          type: TeamType.DEPARTMENT,
          role: this.normalizeNullable(input.role, 100, 'role'),
        };
      case TeamType.OTHER:
        return {
          ...common,
          type: TeamType.OTHER,
          role: this.normalizeNullable(input.role, 100, 'role'),
        };
    }
  }

  private normalizeNullable(
    value: string | null | undefined,
    maxLength: number,
    label: string,
  ): string | null {
    if (value === undefined || value === null) return null;
    const normalized = value.trim();
    if (normalized.length === 0) return null;
    if (normalized.length > maxLength) {
      throw new OrganizationMembershipInputError(`${label}은 ${maxLength}자 이하여야 합니다.`);
    }
    return normalized;
  }

  private normalizeDate(value: Date | null | undefined): Date | null {
    if (value === undefined || value === null) return null;
    if (Number.isNaN(value.getTime())) {
      throw new OrganizationMembershipInputError('joinedAt이 유효하지 않습니다.');
    }
    return value;
  }

  private validateIdentity(input: MembershipIdentityInput): void {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.organizationId, 'organizationId');
    this.validateId(input.membershipId, 'membershipId');
    this.validateType(input.type);
  }

  private validateId(id: bigint, name: string): void {
    if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new OrganizationMembershipInputError(`${name}은 양의 signed BIGINT여야 합니다.`);
    }
  }

  private validateType(type: TeamType): void {
    if (!TEAM_TYPE_SET.has(type)) {
      throw new OrganizationMembershipInputError('지원하지 않는 Team 유형입니다.');
    }
  }

  private validateNow(now: Date): void {
    if (Number.isNaN(now.getTime())) {
      throw new OrganizationMembershipInputError('처리 시각이 유효하지 않습니다.');
    }
  }

  private rethrowMutationError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new OrganizationMembershipConflictError('활성 구성원 또는 리더 권한 충돌입니다.');
    }
    throw error;
  }
}
