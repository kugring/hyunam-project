import { PermissionScopeType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  PermissionGrantService,
  scopedPermissionScope,
  type OrganizationScopeType,
} from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

/** §12 PraiseAccess·ChoirAccess 열람 예외 하한. */
export const WORSHIP_READ_POSITION_LEVEL = 90;

export type WorshipOrgKind = 'praise' | 'choir';

export function scopeTypeForOrg(kind: WorshipOrgKind): OrganizationScopeType {
  return kind === 'praise' ? PermissionScopeType.PRAISE : PermissionScopeType.CHOIR;
}

/**
 * 찬양팀·성가대 열람 판정.
 *
 * 기술스펙 §12·아키텍처 §11.2: 활성 구성원, MEDIA_VIEW/ORG_MANAGE 위임, 직책 레벨 90+.
 */
export async function canAccessWorshipOrganization(input: {
  prisma: PrismaService;
  permissionGrantService: PermissionGrantService;
  positionLevelService: PositionLevelService;
  userId: bigint;
  kind: WorshipOrgKind;
  organizationId: bigint;
}): Promise<boolean> {
  const { prisma, permissionGrantService, positionLevelService, userId, kind, organizationId } =
    input;

  const organization =
    kind === 'praise'
      ? await prisma.praise.findFirst({
          where: { id: organizationId, deleted_at: null },
          select: { id: true },
        })
      : await prisma.choir.findFirst({
          where: { id: organizationId, deleted_at: null },
          select: { id: true },
        });
  if (organization === null) return false;

  const membership =
    kind === 'praise'
      ? await prisma.praiseMember.findFirst({
          where: { praise_id: organizationId, user_id: userId, deleted_at: null },
          select: { id: true },
        })
      : await prisma.choirMember.findFirst({
          where: { choir_id: organizationId, user_id: userId, deleted_at: null },
          select: { id: true },
        });
  if (membership !== null) return true;

  const scope = scopedPermissionScope(scopeTypeForOrg(kind), organizationId);
  if (await permissionGrantService.hasGrant(userId, 'MEDIA_VIEW', scope)) return true;
  if (await permissionGrantService.hasGrant(userId, 'ORG_MANAGE', scope)) return true;

  const position = await positionLevelService.currentPosition(userId);
  return position !== null && position.authorityLevel >= WORSHIP_READ_POSITION_LEVEL;
}
