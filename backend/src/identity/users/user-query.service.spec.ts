import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

import type { PrismaService } from '@/common/database';
import { encodeCursor } from '@/common/http';
import type { PositionLevelService } from '@/identity/positions';

import { UserQueryService } from './user-query.service';

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 41n,
    name: '홍길동',
    nickname: '길동',
    email: 'hong@example.com',
    phone_number: '01012345678',
    deleted_at: null,
    churchPosition: {
      id: 2n,
      code: 'MEMBER',
      name: '성도',
      authority_level: 10,
      deleted_at: null,
    },
    ...overrides,
  };
}

describe('UserQueryService', () => {
  const positionLevelService = {
    requireLevel: jest.fn().mockResolvedValue({ authorityLevel: 80 }),
    currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 80 }),
  } as unknown as PositionLevelService;

  function service(prisma: object) {
    return new UserQueryService(prisma as PrismaService, positionLevelService);
  }

  beforeEach(() => {
    (positionLevelService.requireLevel as jest.Mock).mockReset();
    (positionLevelService.currentPosition as jest.Mock).mockReset();
    (positionLevelService.requireLevel as jest.Mock).mockResolvedValue({ authorityLevel: 80 });
    (positionLevelService.currentPosition as jest.Mock).mockResolvedValue({ authorityLevel: 80 });
  });

  it('목록은 레벨 80을 요구하고 cursor 페이지를 만든다', async () => {
    const rows = [userRow({ id: 42n }), userRow({ id: 41n }), userRow({ id: 40n })];
    const prisma = {
      user: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    const page = await service(prisma).listUsers({ actorUserId: 1n, limit: 2 });

    expect(positionLevelService.requireLevel).toHaveBeenCalledWith(1n, 80);
    expect(page.items).toHaveLength(2);
    expect(page.page_info.has_next).toBe(true);
    expect(page.page_info.next_cursor).toBe(encodeCursor(['41']));
    expect(page.items[0]?.phone).toBe('01012345678');
  });

  it('검색어가 너무 길면 400이다', async () => {
    await expect(
      service({ user: { findMany: jest.fn() } }).listUsers({
        actorUserId: 1n,
        q: 'x'.repeat(101),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('상세는 본인이면 레벨 없이 조회한다', async () => {
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue(userRow()) },
    };

    const view = await service(prisma).getUser(41n, 41n);
    expect(view.id).toBe('41');
    expect(positionLevelService.currentPosition).not.toHaveBeenCalled();
  });

  it('상세는 타인·레벨 부족이면 403이다', async () => {
    (positionLevelService.currentPosition as jest.Mock).mockResolvedValueOnce({
      authorityLevel: 10,
    });
    await expect(service({}).getUser(1n, 41n)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('없는 사용자는 404이다', async () => {
    (positionLevelService.currentPosition as jest.Mock).mockResolvedValueOnce({
      authorityLevel: 80,
    });
    const prisma = { user: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(service(prisma).getUser(1n, 41n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('memberships는 세 조직 종류를 합치고 세션 역할을 role_or_part로 편다', async () => {
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 41n }) },
      worshipTeamMember: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 1n,
            is_leader: true,
            worshipTeam: { id: 10n, name: '찬양1' },
            defaultSessionRole: { name: '메인 건반' },
          },
        ]),
      },
      departmentMember: {
        findMany: jest.fn().mockResolvedValue([
          { id: 3n, role: '총무', is_leader: false, department: { id: 30n, name: '총무부' } },
        ]),
      },
      otherMember: {
        findMany: jest.fn().mockResolvedValue([
          { id: 4n, role: null, is_leader: false, other: { id: 40n, name: '기타' } },
        ]),
      },
    };

    const result = await service(prisma).listMemberships(41n, 41n);
    expect(result.items).toHaveLength(3);
    expect(result.items.map((item) => item.kind)).toEqual(['worship', 'department', 'other']);
    expect(result.items[0]?.role_or_part).toBe('메인 건반');
  });

  /*
   * 여기 있는 셋은 전에 없던 동작이다. scope가 없어서 보관된 사용자를 요청할 길이
   * 없었고, 그래서 `POST /users/{id}/restore`는 복원할 대상을 고를 수 없는 라우트였다.
   */
  it('기본 범위는 활성 사용자만이다', async () => {
    const prisma = { user: { findMany: jest.fn().mockResolvedValue([]) } };
    await service(prisma).listUsers({ actorUserId: 1n });

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ deleted_at: null }) }),
    );
  });

  it('DELETED 범위는 보관된 사용자만 찾는다', async () => {
    const prisma = { user: { findMany: jest.fn().mockResolvedValue([]) } };
    await service(prisma).listUsers({ actorUserId: 1n, scope: 'DELETED' });

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: { not: null } }),
      }),
    );
  });

  it('ALL 범위는 보관 여부로 거르지 않는다', async () => {
    const prisma = { user: { findMany: jest.fn().mockResolvedValue([]) } };
    await service(prisma).listUsers({ actorUserId: 1n, scope: 'ALL' });

    const where = prisma.user.findMany.mock.calls[0][0].where;
    expect(where).not.toHaveProperty('deleted_at');
  });

  it('직책이 보관돼도 사용자가 목록에서 사라지지 않는다', async () => {
    // 전에는 churchPosition: { deleted_at: null }이 걸려 있어서, 직책 하나를 보관하면
    // 그 직책을 가진 성도가 통째로 사라졌다. 사용 여부는 사용자의 deleted_at으로만 본다.
    const prisma = { user: { findMany: jest.fn().mockResolvedValue([]) } };
    await service(prisma).listUsers({ actorUserId: 1n });

    const where = prisma.user.findMany.mock.calls[0][0].where;
    expect(where).not.toHaveProperty('churchPosition');
  });

  it('보관된 사용자도 상세로 열린다', async () => {
    // 복원 화면이 성립하려면 보관된 사용자를 볼 수 있어야 한다.
    const archived = userRow({ deleted_at: new Date('2026-07-01T10:00:00.000Z') });
    const prisma = { user: { findFirst: jest.fn().mockResolvedValue(archived) } };
    const user = await service(prisma).getUser(41n, 41n);

    expect(user.deleted_at).toBe('2026-07-01T10:00:00.000Z');
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 41n } }),
    );
  });
});
