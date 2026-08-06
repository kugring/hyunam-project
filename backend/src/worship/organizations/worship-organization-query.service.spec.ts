import { NotFoundException } from '@nestjs/common';

import { encodeCursor } from '@/common/http';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { WorshipOrganizationQueryService } from './worship-organization-query.service';

describe('WorshipOrganizationQueryService', () => {
  function service(overrides: {
    prisma?: Record<string, unknown>;
    grants?: Partial<PermissionGrantService>;
    positions?: Partial<PositionLevelService>;
  } = {}) {
    const prisma = {
      praise: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      choir: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      praiseMember: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      choirMember: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      userPermissionGrant: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      ...overrides.prisma,
    };
    return new WorshipOrganizationQueryService(
      prisma as never,
      {
        hasOrganizationCreationGrant: jest.fn().mockResolvedValue(false),
        hasGrant: jest.fn().mockResolvedValue(false),
        ...overrides.grants,
      } as unknown as PermissionGrantService,
      {
        currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 50 }),
        ...overrides.positions,
      } as unknown as PositionLevelService,
    );
  }

  it('레벨 90+면 전체 찬양팀을 본다', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 2n, team_id: 20n, name: '팀', description: null },
    ]);
    const query = service({
      prisma: { praise: { findMany, findFirst: jest.fn() } },
      positions: { currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 90 }) },
    });
    const page = await query.listPraises({ actorUserId: 1n, limit: 1 });
    expect(page.items[0]?.id).toBe('2');
    expect(page.page_info.next_cursor).toBeNull();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ id: expect.anything() }),
      }),
    );
  });

  it('구성원·scoped grant만 접근 가능할 때 id 필터를 건다', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const query = service({
      prisma: {
        praise: { findMany, findFirst: jest.fn() },
        praiseMember: {
          findMany: jest.fn().mockResolvedValue([{ praise_id: 3n }]),
          findFirst: jest.fn(),
        },
        userPermissionGrant: {
          findMany: jest.fn().mockResolvedValue([{ scope_id: 4n }]),
        },
      },
    });
    await query.listPraises({ actorUserId: 1n });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: expect.arrayContaining([3n, 4n]) } }),
      }),
    );
  });

  it('없는 찬양팀은 404이다', async () => {
    await expect(service().getPraise(9n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('구성원 목록은 id desc 커서다', async () => {
    const query = service({
      prisma: {
        praise: {
          findMany: jest.fn(),
          findFirst: jest.fn().mockResolvedValue({
            id: 1n,
            team_id: 10n,
            name: '팀',
            description: null,
          }),
        },
        praiseMember: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 8n,
              user_id: 41n,
              part: 'keys',
              is_leader: false,
              joined_at: null,
            },
            {
              id: 7n,
              user_id: 42n,
              part: null,
              is_leader: true,
              joined_at: null,
            },
          ]),
          findFirst: jest.fn(),
        },
      },
    });
    const page = await query.listPraiseMembers({ praiseId: 1n, limit: 1 });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['8']));
  });
});
