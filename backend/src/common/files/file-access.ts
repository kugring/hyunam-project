import { FileAccessScope } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';
import {
  canAccessWorshipOrganization,
  WORSHIP_READ_POSITION_LEVEL,
  type WorshipOrgKind,
} from '@/worship/access';

export interface FileAccessOrganization {
  kind: WorshipOrgKind;
  organizationId: bigint;
}

/**
 * TEAM_MEMBER 파일의 팀 소속은 FileObject에 FK가 없어 콘티·연습 역참조로 모은다.
 */
export async function resolveWorshipOrganizationsForFile(
  prisma: PrismaService,
  fileId: bigint,
): Promise<FileAccessOrganization[]> {
  const [praiseItems, choirPieces, practiceVersions, practiceRenders] = await Promise.all([
    prisma.praiseSetlistItem.findMany({
      where: {
        source_score_file_id: fileId,
        deleted_at: null,
        praiseSetlist: { deleted_at: null },
      },
      select: { praiseSetlist: { select: { praise_id: true } } },
    }),
    prisma.choirSetlistPiece.findMany({
      where: {
        score_file_id: fileId,
        deleted_at: null,
        choirSetlist: { deleted_at: null },
      },
      select: { choirSetlist: { select: { choir_id: true } } },
    }),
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
              select: {
                praiseSetlist: { select: { praise_id: true } },
                choirSetlist: { select: { choir_id: true } },
              },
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
                  select: {
                    praiseSetlist: { select: { praise_id: true } },
                    choirSetlist: { select: { choir_id: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const found = new Map<string, FileAccessOrganization>();
  const add = (kind: WorshipOrgKind, organizationId: bigint): void => {
    found.set(`${kind}:${organizationId}`, { kind, organizationId });
  };

  for (const item of praiseItems) add('praise', item.praiseSetlist.praise_id);
  for (const piece of choirPieces) add('choir', piece.choirSetlist.choir_id);

  for (const version of practiceVersions) {
    const room = version.practiceRoomItem.practiceRoom;
    if (room.praiseSetlist !== null) add('praise', room.praiseSetlist.praise_id);
    if (room.choirSetlist !== null) add('choir', room.choirSetlist.choir_id);
  }

  for (const render of practiceRenders) {
    const room = render.practiceItemVersion.practiceRoomItem.practiceRoom;
    if (room.praiseSetlist !== null) add('praise', room.praiseSetlist.praise_id);
    if (room.choirSetlist !== null) add('choir', room.choirSetlist.choir_id);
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
    const allowed = await canAccessWorshipOrganization({
      prisma,
      permissionGrantService,
      positionLevelService,
      userId,
      kind: organization.kind,
      organizationId: organization.organizationId,
    });
    if (allowed) return true;
  }

  if (organizations.length === 0) {
    const position = await positionLevelService.currentPosition(userId);
    return position !== null && position.authorityLevel >= WORSHIP_READ_POSITION_LEVEL;
  }
  return false;
}
