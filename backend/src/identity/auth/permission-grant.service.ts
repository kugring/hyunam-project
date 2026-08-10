import { ForbiddenException, Injectable } from '@nestjs/common';
import { PermissionScopeType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  globalPermissionScope,
  type OrganizationScopeType,
  type PermissionCode,
  type PermissionScope,
  scopedPermissionScope,
} from './permission.types';

@Injectable()
export class PermissionGrantService {
  constructor(private readonly prisma: PrismaService) {}

  hasGrant(userId: bigint, permissionCode: PermissionCode, scope: PermissionScope): Promise<boolean> {
    return this.findGrant(userId, permissionCode, scope, false);
  }

  hasDelegableGrant(
    userId: bigint,
    permissionCode: PermissionCode,
    scope: PermissionScope,
  ): Promise<boolean> {
    return this.findGrant(userId, permissionCode, scope, true);
  }

  async requireGrant(
    userId: bigint,
    permissionCode: PermissionCode,
    scope: PermissionScope,
  ): Promise<void> {
    if (!(await this.hasGrant(userId, permissionCode, scope))) {
      throw new ForbiddenException('요청한 범위에 대한 권한이 없습니다.');
    }
  }

  hasOrganizationCreationGrant(userId: bigint): Promise<boolean> {
    return this.hasGrant(userId, 'ORG_MANAGE', globalPermissionScope());
  }

  hasOrganizationManagementGrant(
    userId: bigint,
    scopeType: OrganizationScopeType,
    scopeId: bigint,
  ): Promise<boolean> {
    return this.hasGrant(userId, 'ORG_MANAGE', scopedPermissionScope(scopeType, scopeId));
  }

  private async findGrant(
    userId: bigint,
    permissionCode: PermissionCode,
    scope: PermissionScope,
    requireDelegation: boolean,
  ): Promise<boolean> {
    if (userId <= 0n) {
      throw new Error('User ID는 양수여야 합니다.');
    }

    const grant = await this.prisma.userPermissionGrant.findFirst({
      where: this.grantWhere(userId, permissionCode, scope, requireDelegation),
      select: { id: true },
    });

    return grant !== null;
  }

  private grantWhere(
    userId: bigint,
    permissionCode: PermissionCode,
    scope: PermissionScope,
    requireDelegation: boolean,
  ): Prisma.UserPermissionGrantWhereInput {
    const common: Prisma.UserPermissionGrantWhereInput = {
      grantee_user_id: userId,
      permission_code: permissionCode,
      deleted_at: null,
      grantee: { deleted_at: null },
      ...(requireDelegation ? { can_delegate: true } : {}),
    };

    if (scope.type === PermissionScopeType.GLOBAL) {
      if (scope.id !== null) {
        throw new Error('GLOBAL permission scope ID는 null이어야 합니다.');
      }
      return { ...common, scope_type: PermissionScopeType.GLOBAL, scope_id: null };
    }
    if (scope.id <= 0n) {
      throw new Error('permission scope ID는 양수여야 합니다.');
    }

    return {
      ...common,
      OR: [
        { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
        { scope_type: scope.type, scope_id: scope.id },
      ],
    };
  }
}
