import { FileAccessScope } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { canAccessFileObject, resolveWorshipOrganizationsForFile } from './file-access';

describe('resolveWorshipOrganizationsForFile', () => {
  it('연습방 스냅샷 역참조로 팀을 모으고 중복은 하나로 접는다', async () => {
    const prisma = {
      practiceItemVersion: {
        findMany: jest.fn().mockResolvedValue([
          { practiceRoomItem: { practiceRoom: { setList: { worship_team_id: 3n } } } },
        ]),
      },
      practiceRender: {
        findMany: jest.fn().mockResolvedValue([
          {
            practiceItemVersion: {
              practiceRoomItem: { practiceRoom: { setList: { worship_team_id: 3n } } },
            },
          },
          {
            practiceItemVersion: {
              practiceRoomItem: { practiceRoom: { setList: { worship_team_id: 5n } } },
            },
          },
        ]),
      },
    } as unknown as PrismaService;

    await expect(resolveWorshipOrganizationsForFile(prisma, 9n)).resolves.toEqual([
      { worshipTeamId: 3n },
      { worshipTeamId: 5n },
    ]);
  });
});

describe('canAccessFileObject', () => {
  function baseFile(overrides: Record<string, unknown> = {}) {
    return {
      id: 9n,
      access_scope: FileAccessScope.PUBLIC,
      minimum_authority_level: null,
      uploaded_by_user_id: 1n,
      ...overrides,
    };
  }

  it('업로더는 scope와 무관하게 통과한다', async () => {
    const prisma = {
      fileObject: {
        findFirst: jest.fn().mockResolvedValue(
          baseFile({
            access_scope: FileAccessScope.POSITION_LEVEL,
            minimum_authority_level: 90,
            uploaded_by_user_id: 41n,
          }),
        ),
      },
    } as unknown as PrismaService;

    await expect(
      canAccessFileObject({
        prisma,
        permissionGrantService: {} as PermissionGrantService,
        positionLevelService: {} as PositionLevelService,
        userId: 41n,
        fileId: 9n,
      }),
    ).resolves.toBe(true);
  });

  it('PUBLIC은 인증 사용자면 통과한다', async () => {
    const prisma = {
      fileObject: { findFirst: jest.fn().mockResolvedValue(baseFile()) },
    } as unknown as PrismaService;

    await expect(
      canAccessFileObject({
        prisma,
        permissionGrantService: {} as PermissionGrantService,
        positionLevelService: {} as PositionLevelService,
        userId: 41n,
        fileId: 9n,
      }),
    ).resolves.toBe(true);
  });

  it('POSITION_LEVEL은 직책 하한을 본다', async () => {
    const prisma = {
      fileObject: {
        findFirst: jest.fn().mockResolvedValue(
          baseFile({
            access_scope: FileAccessScope.POSITION_LEVEL,
            minimum_authority_level: 80,
          }),
        ),
      },
    } as unknown as PrismaService;
    const positionLevelService = {
      currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 80 }),
    } as unknown as PositionLevelService;

    await expect(
      canAccessFileObject({
        prisma,
        permissionGrantService: {} as PermissionGrantService,
        positionLevelService,
        userId: 41n,
        fileId: 9n,
      }),
    ).resolves.toBe(true);
  });

  it('삭제됐거나 없으면 false', async () => {
    const prisma = {
      fileObject: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;

    await expect(
      canAccessFileObject({
        prisma,
        permissionGrantService: {} as PermissionGrantService,
        positionLevelService: {} as PositionLevelService,
        userId: 41n,
        fileId: 9n,
      }),
    ).resolves.toBe(false);
  });

  it('TEAM_MEMBER는 역참조 조직 열람으로 통과한다', async () => {
    const prisma = {
      fileObject: {
        findFirst: jest.fn().mockResolvedValue(
          baseFile({ access_scope: FileAccessScope.TEAM_MEMBER }),
        ),
      },
      practiceItemVersion: {
        findMany: jest.fn().mockResolvedValue([
          { practiceRoomItem: { practiceRoom: { setList: { worship_team_id: 3n } } } },
        ]),
      },
      practiceRender: { findMany: jest.fn().mockResolvedValue([]) },
      worshipTeam: { findFirst: jest.fn().mockResolvedValue({ id: 3n }) },
      worshipTeamMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    } as unknown as PrismaService;

    await expect(
      canAccessFileObject({
        prisma,
        permissionGrantService: { hasGrant: jest.fn() } as unknown as PermissionGrantService,
        positionLevelService: { currentPosition: jest.fn() } as unknown as PositionLevelService,
        userId: 41n,
        fileId: 9n,
      }),
    ).resolves.toBe(true);
  });

  it('TEAM_MEMBER에 역참조가 없으면 레벨 90만 통과한다', async () => {
    const prisma = {
      fileObject: {
        findFirst: jest.fn().mockResolvedValue(
          baseFile({ access_scope: FileAccessScope.TEAM_MEMBER }),
        ),
      },
      practiceItemVersion: { findMany: jest.fn().mockResolvedValue([]) },
      practiceRender: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;
    const positionLevelService = {
      currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 90 }),
    } as unknown as PositionLevelService;

    await expect(
      canAccessFileObject({
        prisma,
        permissionGrantService: {} as PermissionGrantService,
        positionLevelService,
        userId: 41n,
        fileId: 9n,
      }),
    ).resolves.toBe(true);
  });
});
