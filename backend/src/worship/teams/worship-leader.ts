import { PermissionScopeType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';

/**
 * 인도자 판정.
 *
 * 정책 §10.4: 콘티·편성·세션 역할 쓰기는 `WorshipTeamMember.is_leader`(인도자) 또는
 * `ORG_MANAGE` GLOBAL·해당 `WORSHIP` scope를 요구한다. 직책 레벨 90+ 열람 예외는
 * 관리 권한을 포함하지 않으므로 여기서 보지 않는다.
 */
export async function isWorshipLeader(input: {
  prisma: PrismaService;
  permissionGrantService: PermissionGrantService;
  userId: bigint;
  worshipTeamId: bigint;
}): Promise<boolean> {
  const { prisma, permissionGrantService, userId, worshipTeamId } = input;

  const leadership = await prisma.worshipTeamMember.findFirst({
    where: {
      worship_team_id: worshipTeamId,
      user_id: userId,
      is_leader: true,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (leadership !== null) return true;

  return permissionGrantService.hasOrganizationManagementGrant(
    userId,
    PermissionScopeType.WORSHIP,
    worshipTeamId,
  );
}
