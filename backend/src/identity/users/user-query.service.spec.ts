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

  it('memberships는 네 조직 종류를 합친다', async () => {
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 41n }) },
      praiseMember: {
        findMany: jest.fn().mockResolvedValue([
          { id: 1n, part: '보컬', is_leader: true, praise: { id: 10n, name: '찬양1' } },
        ]),
      },
      choirMember: {
        findMany: jest.fn().mockResolvedValue([
          { id: 2n, voice_part: 'Soprano', is_leader: false, choir: { id: 20n, name: '성가1' } },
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
    expect(result.items).toHaveLength(4);
    expect(result.items.map((item) => item.kind)).toEqual([
      'praise',
      'choir',
      'department',
      'other',
    ]);
    expect(result.items[1]?.role_or_part).toBe('Soprano');
  });
});
