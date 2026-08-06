import { Injectable } from '@nestjs/common';
import {
  PermissionGrantSource,
  PermissionScopeType,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  PERMISSION_CODES,
  type PermissionCode,
  type PermissionScope,
} from '@/identity/auth';

import {
  PermissionGrantConflictError,
  PermissionGrantForbiddenError,
  PermissionGrantInputError,
  PermissionGrantNotFoundError,
  PermissionGrantScopeUnavailableError,
} from './permission-grant.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const PERMISSION_CODE_SET = new Set<string>(PERMISSION_CODES);
const ORG_MANAGE_SCOPE_TYPES = new Set<PermissionScopeType>([
  PermissionScopeType.GLOBAL,
  PermissionScopeType.PRAISE,
  PermissionScopeType.CHOIR,
  PermissionScopeType.DEPARTMENT,
  PermissionScopeType.OTHER,
]);
const MINIMUM_GRANT_LEVEL: Record<PermissionCode, number> = {
  MEDIA_VIEW: 80,
  MEDIA_UPLOAD: 80,
  MEDIA_EDIT_OWN: 80,
  MEDIA_EDIT_ANY: 90,
  MEDIA_PUBLISH: 90,
  MEDIA_ARCHIVE: 90,
  MEDIA_PERMISSION_GRANT: 100,
  ORG_MANAGE: 80,
  LEDGER_ADJUST: 100,
};

export interface GrantPermissionInput {
  actorUserId: bigint;
  granteeUserId: bigint;
  permissionCode: PermissionCode;
  scope: PermissionScope;
  canDelegate?: boolean;
  reason?: string | null;
}

export interface GrantedPermission {
  id: bigint;
  granteeUserId: bigint;
  permissionCode: PermissionCode;
  scopeType: PermissionScopeType;
  scopeId: bigint | null;
  canDelegate: boolean;
  grantedByUserId: bigint;
}

export interface RevokePermissionInput {
  actorUserId: bigint;
  permissionGrantId: bigint;
}

@Injectable()
export class PermissionGrantLifecycleService {
  constructor(private readonly prisma: PrismaService) {}

  async grantManual(
    input: GrantPermissionInput,
    now = new Date(),
  ): Promise<GrantedPermission> {
    this.validateGrantInput(input, now);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const [actor, grantee] = await Promise.all([
            this.activeUserWithPosition(transaction, input.actorUserId),
            this.activeUserWithPosition(transaction, input.granteeUserId),
          ]);
          if (actor === null || grantee === null) {
            throw new PermissionGrantForbiddenError('활성 사용자와 현재 직책이 필요합니다.');
          }
          if (input.actorUserId === input.granteeUserId) {
            throw new PermissionGrantForbiddenError('자기 자신에게 권한을 부여할 수 없습니다.');
          }

          const actorLevel = actor.churchPosition.authority_level;
          const minimumLevel = MINIMUM_GRANT_LEVEL[input.permissionCode];
          if (actorLevel < minimumLevel) {
            throw new PermissionGrantForbiddenError('직책 레벨이 권한 부여 상한보다 낮습니다.');
          }
          if (
            actorLevel < 100 &&
            (input.scope.type === PermissionScopeType.GLOBAL || input.canDelegate === true)
          ) {
            throw new PermissionGrantForbiddenError(
              'GLOBAL 또는 재위임 권한은 레벨 100만 부여할 수 있습니다.',
            );
          }

          await this.assertScopeExists(transaction, input.scope);
          if (actorLevel < 100) {
            const [hasTargetDelegation, hasGrantPermission] = await Promise.all([
              this.hasCoveringGrant(
                transaction,
                input.actorUserId,
                input.permissionCode,
                input.scope,
                true,
              ),
              this.hasCoveringGrant(
                transaction,
                input.actorUserId,
                'MEDIA_PERMISSION_GRANT',
                input.scope,
                false,
              ),
            ]);
            if (!hasTargetDelegation || !hasGrantPermission) {
              throw new PermissionGrantForbiddenError(
                '보유한 작업 권한·범위 또는 권한 부여 권한을 넘을 수 없습니다.',
              );
            }
          }

          const existing = await transaction.userPermissionGrant.findFirst({
            where: {
              grantee_user_id: input.granteeUserId,
              permission_code: input.permissionCode,
              scope_type: input.scope.type,
              scope_id: input.scope.id,
              grant_source: PermissionGrantSource.MANUAL,
              deleted_at: null,
            },
            select: { id: true },
          });
          if (existing !== null) {
            throw new PermissionGrantConflictError('동일한 활성 MANUAL 권한이 이미 있습니다.');
          }

          const reason = this.normalizeReason(input.reason);
          const grant = await transaction.userPermissionGrant.create({
            data: {
              grantee_user_id: input.granteeUserId,
              permission_code: input.permissionCode,
              scope_type: input.scope.type,
              scope_id: input.scope.id,
              can_delegate: input.canDelegate ?? false,
              grant_source: PermissionGrantSource.MANUAL,
              granted_by_user_id: input.actorUserId,
              reason,
            },
            select: { id: true },
          });
          await transaction.auditLog.create({
            data: {
              actor_user_id: input.actorUserId,
              action: 'PERMISSION_GRANT_CREATED',
              target_type: 'USER_PERMISSION_GRANT',
              target_id: grant.id,
              occurred_at: now,
              metadata: {
                granteeUserId: input.granteeUserId.toString(10),
                permissionCode: input.permissionCode,
                scopeType: input.scope.type,
                scopeId: input.scope.id?.toString(10) ?? null,
                canDelegate: input.canDelegate ?? false,
                grantSource: PermissionGrantSource.MANUAL,
                reason,
              },
            },
          });
          return {
            id: grant.id,
            granteeUserId: input.granteeUserId,
            permissionCode: input.permissionCode,
            scopeType: input.scope.type,
            scopeId: input.scope.id,
            canDelegate: input.canDelegate ?? false,
            grantedByUserId: input.actorUserId,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new PermissionGrantConflictError('동일한 활성 MANUAL 권한이 이미 있습니다.');
      }
      throw error;
    }
  }

  async revokeManual(input: RevokePermissionInput, now = new Date()): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.permissionGrantId, 'permissionGrantId');
    if (Number.isNaN(now.getTime())) throw new PermissionGrantInputError('회수 시각이 유효하지 않습니다.');

    await this.prisma.$transaction(
      async (transaction) => {
        const [actor, grant] = await Promise.all([
          this.activeUserWithPosition(transaction, input.actorUserId),
          transaction.userPermissionGrant.findFirst({
            where: { id: input.permissionGrantId, deleted_at: null },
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
          }),
        ]);
        if (actor === null) {
          throw new PermissionGrantForbiddenError('활성 회수자와 현재 직책이 필요합니다.');
        }
        if (grant === null) throw new PermissionGrantNotFoundError('활성 권한을 찾을 수 없습니다.');
        if (grant.grant_source !== PermissionGrantSource.MANUAL) {
          throw new PermissionGrantForbiddenError('ORG_LEADER 권한은 리더 동기화 경로에서만 회수합니다.');
        }
        if (
          input.actorUserId !== grant.granted_by_user_id &&
          actor.churchPosition.authority_level < 100
        ) {
          throw new PermissionGrantForbiddenError('원 부여자 또는 레벨 100만 회수할 수 있습니다.');
        }

        const updated = await transaction.userPermissionGrant.updateMany({
          where: {
            id: grant.id,
            grant_source: PermissionGrantSource.MANUAL,
            deleted_at: null,
          },
          data: { deleted_at: now, revoked_by_user_id: input.actorUserId },
        });
        if (updated.count !== 1) {
          throw new PermissionGrantConflictError('권한이 이미 회수되었습니다.');
        }
        await transaction.auditLog.create({
          data: {
            actor_user_id: input.actorUserId,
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
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private activeUserWithPosition(transaction: Prisma.TransactionClient, userId: bigint) {
    return transaction.user.findFirst({
      where: { id: userId, deleted_at: null, churchPosition: { deleted_at: null } },
      select: { id: true, churchPosition: { select: { authority_level: true } } },
    });
  }

  private hasCoveringGrant(
    transaction: Prisma.TransactionClient,
    userId: bigint,
    permissionCode: PermissionCode,
    scope: PermissionScope,
    requireDelegable: boolean,
  ): Promise<boolean> {
    const scopeWhere =
      scope.type === PermissionScopeType.GLOBAL
        ? { scope_type: PermissionScopeType.GLOBAL, scope_id: null }
        : {
            OR: [
              { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
              { scope_type: scope.type, scope_id: scope.id },
            ],
          };
    return transaction.userPermissionGrant
      .findFirst({
        where: {
          grantee_user_id: userId,
          permission_code: permissionCode,
          deleted_at: null,
          ...(requireDelegable ? { can_delegate: true } : {}),
          ...scopeWhere,
        },
        select: { id: true },
      })
      .then((grant) => grant !== null);
  }

  private async assertScopeExists(
    transaction: Prisma.TransactionClient,
    scope: PermissionScope,
  ): Promise<void> {
    if (scope.type === PermissionScopeType.GLOBAL) return;
    const where = { id: scope.id, deleted_at: null };
    let target: { id: bigint } | null;
    switch (scope.type) {
      case PermissionScopeType.TEAM:
        target = await transaction.team.findFirst({ where, select: { id: true } });
        break;
      case PermissionScopeType.PRAISE:
        target = await transaction.praise.findFirst({ where, select: { id: true } });
        break;
      case PermissionScopeType.CHOIR:
        target = await transaction.choir.findFirst({ where, select: { id: true } });
        break;
      case PermissionScopeType.DEPARTMENT:
        target = await transaction.department.findFirst({ where, select: { id: true } });
        break;
      case PermissionScopeType.OTHER:
        target = await transaction.other.findFirst({ where, select: { id: true } });
        break;
      case PermissionScopeType.RESOURCE:
        target = await transaction.resourceFile.findFirst({ where, select: { id: true } });
        break;
      default:
        throw new PermissionGrantInputError('지원하지 않는 permission scope입니다.');
    }
    if (target === null) {
      throw new PermissionGrantScopeUnavailableError('활성 scope target을 찾을 수 없습니다.');
    }
  }

  private validateGrantInput(input: GrantPermissionInput, now: Date): void {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.granteeUserId, 'granteeUserId');
    if (!PERMISSION_CODE_SET.has(input.permissionCode)) {
      throw new PermissionGrantInputError('지원하지 않는 permission code입니다.');
    }
    if (Number.isNaN(now.getTime())) throw new PermissionGrantInputError('부여 시각이 유효하지 않습니다.');
    if (
      input.scope.type === PermissionScopeType.GLOBAL
        ? input.scope.id !== null
        : input.scope.id === null ||
          input.scope.id <= 0n ||
          input.scope.id > MYSQL_SIGNED_BIGINT_MAX
    ) {
      throw new PermissionGrantInputError('permission scope 형식이 유효하지 않습니다.');
    }
    if (
      input.permissionCode === 'ORG_MANAGE' &&
      !ORG_MANAGE_SCOPE_TYPES.has(input.scope.type)
    ) {
      throw new PermissionGrantInputError('ORG_MANAGE에 허용하지 않는 scope입니다.');
    }
    if (
      input.permissionCode === 'LEDGER_ADJUST' &&
      input.scope.type !== PermissionScopeType.GLOBAL
    ) {
      throw new PermissionGrantInputError('LEDGER_ADJUST는 GLOBAL scope만 허용합니다.');
    }
  }

  private validateId(id: bigint, name: string): void {
    if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PermissionGrantInputError(`${name}은 양의 signed BIGINT여야 합니다.`);
    }
  }

  private normalizeReason(reason: string | null | undefined): string | null {
    if (reason === undefined || reason === null) return null;
    const normalized = reason.trim();
    if (normalized.length === 0) return null;
    if (normalized.length > 500) throw new PermissionGrantInputError('권한 부여 사유가 너무 깁니다.');
    return normalized;
  }

  private isUniqueConflict(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }
}
