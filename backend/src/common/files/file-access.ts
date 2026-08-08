import { FileAccessScope } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';
import { canAccessWorshipTeam, WORSHIP_READ_POSITION_LEVEL } from '@/common/worship-access';

export interface FileAccessOrganization {
  worshipTeamId: bigint;
}

/**
 * TEAM_MEMBER 파일의 팀 소속은 FileObject에 FK가 없어 악보·연습 역참조로 모은다.
 *
 * 성가대 통합(D-1)으로 praise/choir 두 갈래가 하나가 되었고, 악보 출처는
 * `RenditionScore`(곡 카탈로그)와 연습방 스냅샷 두 경로다.
 */
export async function resolveWorshipOrganizationsForFile(
  prisma: PrismaService,
  fileId: bigint,
): Promise<FileAccessOrganization[]> {
  const [practiceVersions, practiceRenders] = await Promise.all([
    prisma.practiceItemVersion.findMany({
      where: {
        source_file_id: fileId,
        deleted_at: null,
        practiceRoomItem: {
          deleted_at: null,
          practiceRoom: { deleted_at: null },
        },
      },
      select: {
        practiceRoomItem: {
          select: {
            practiceRoom: {
              select: { setList: { select: { worship_team_id: true } } },
            },
          },
        },
      },
    }),
    prisma.practiceRender.findMany({
      where: {
        file_id: fileId,
        deleted_at: null,
        practiceItemVersion: {
          deleted_at: null,
          practiceRoomItem: {
            deleted_at: null,
            practiceRoom: { deleted_at: null },
          },
        },
      },
      select: {
        practiceItemVersion: {
          select: {
            practiceRoomItem: {
              select: {
                practiceRoom: {
                  select: { setList: { select: { worship_team_id: true } } },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const found = new Map<string, FileAccessOrganization>();
  const add = (worshipTeamId: bigint): void => {
    found.set(worshipTeamId.toString(), { worshipTeamId });
  };

  for (const version of practiceVersions) {
    add(version.practiceRoomItem.practiceRoom.setList.worship_team_id);
  }
  for (const render of practiceRenders) {
    add(render.practiceItemVersion.practiceRoomItem.practiceRoom.setList.worship_team_id);
  }

  return [...found.values()];
}

/**
 * FileObject 다운로드·메타 열람 판정.
 *
 * PUBLIC=인증 사용자, POSITION_LEVEL=직책 하한, TEAM_MEMBER=역참조 조직 열람 또는 업로더/레벨 90.
 */
export async function canAccessFileObject(input: {
  prisma: PrismaService;
  permissionGrantService: PermissionGrantService;
  positionLevelService: PositionLevelService;
  userId: bigint;
  fileId: bigint;
}): Promise<boolean> {
  const { prisma, permissionGrantService, positionLevelService, userId, fileId } = input;

  const file = await prisma.fileObject.findFirst({
    where: { id: fileId, deleted_at: null },
    select: {
      id: true,
      access_scope: true,
      minimum_authority_level: true,
      uploaded_by_user_id: true,
    },
  });
  if (file === null) return false;
  if (file.uploaded_by_user_id === userId) return true;

  if (file.access_scope === FileAccessScope.PUBLIC) return true;

  if (file.access_scope === FileAccessScope.POSITION_LEVEL) {
    if (file.minimum_authority_level === null) return false;
    const position = await positionLevelService.currentPosition(userId);
    return position !== null && position.authorityLevel >= file.minimum_authority_level;
  }

  // TEAM_MEMBER
  const organizations = await resolveWorshipOrganizationsForFile(prisma, fileId);
  for (const organization of organizations) {
    const allowed = await canAccessWorshipTeam({
      prisma,
      permissionGrantService,
      positionLevelService,
      userId,
      worshipTeamId: organization.worshipTeamId,
    });
    if (allowed) return true;
  }

  if (organizations.length === 0) {
    const position = await positionLevelService.currentPosition(userId);
    return position !== null && position.authorityLevel >= WORSHIP_READ_POSITION_LEVEL;
  }
  return false;
}
