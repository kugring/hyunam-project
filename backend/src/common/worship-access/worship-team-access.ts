import { PermissionScopeType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService, scopedPermissionScope } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

/** 아키텍처 §11.2 팀 자료 열람 예외 하한. */
export const WORSHIP_READ_POSITION_LEVEL = 90;

/**
 * WorshipTeam 열람 판정.
 *
 * 아키텍처 §11.2: 활성 구성원, MEDIA_VIEW/ORG_MANAGE 위임, 직책 레벨 90+.
 *
 * 찬양팀·성가대 통합(D-1)으로 구 `canAccessWorshipOrganization`의 praise/choir 분기가 사라졌다.
 * 워십 모듈이 W-03에서 다시 생기면 이 함수를 그쪽으로 옮기고 여기서는 re-export만 남긴다.
 */
export async function canAccessWorshipTeam(input: {
  prisma: PrismaService;
  permissionGrantService: PermissionGrantService;
  positionLevelService: PositionLevelService;
  userId: bigint;
  worshipTeamId: bigint;
}): Promise<boolean> {
  const { prisma, permissionGrantService, positionLevelService, userId, worshipTeamId } = input;

  const team = await prisma.worshipTeam.findFirst({
    where: { id: worshipTeamId, deleted_at: null },
    select: { id: true },
  });
  if (team === null) return false;

  const membership = await prisma.worshipTeamMember.findFirst({
    where: { worship_team_id: worshipTeamId, user_id: userId, deleted_at: null },
    select: { id: true },
  });
  if (membership !== null) return true;

  const scope = scopedPermissionScope(PermissionScopeType.WORSHIP, worshipTeamId);
  if (await permissionGrantService.hasGrant(userId, 'MEDIA_VIEW', scope)) return true;
  if (await permissionGrantService.hasGrant(userId, 'ORG_MANAGE', scope)) return true;

  const position = await positionLevelService.currentPosition(userId);
  return position !== null && position.authorityLevel >= WORSHIP_READ_POSITION_LEVEL;
}
