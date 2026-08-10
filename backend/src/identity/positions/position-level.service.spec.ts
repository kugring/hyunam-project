import { ForbiddenException } from '@nestjs/common';

import type { PrismaService } from '@/common/database';

import { PositionLevelService } from './position-level.service';

describe('PositionLevelService', () => {
  it('활성 User와 활성 ChurchPosition의 현재 직책을 반환한다', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      churchPosition: { id: 2n, code: 'PASTOR', name: '목사', authority_level: 90 },
    });
    const prisma = { user: { findFirst } } as unknown as PrismaService;

    await expect(new PositionLevelService(prisma).currentPosition(1n)).resolves.toEqual({
      id: 2n,
      code: 'PASTOR',
      name: '목사',
      authorityLevel: 90,
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 1n, deleted_at: null, churchPosition: { deleted_at: null } },
      select: {
        churchPosition: {
          select: { id: true, code: true, name: true, authority_level: true },
        },
      },
    });
  });

  it('삭제 User·삭제 직책·없는 User는 null로 fail-closed한다', async () => {
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    await expect(new PositionLevelService(prisma).currentPosition(1n)).resolves.toBeNull();
  });

  it('현재 레벨이 최소값 이상이면 승인한다', async () => {
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue({
          churchPosition: { id: 2n, code: 'ELDER', name: '장로', authority_level: 70 },
        }),
      },
    } as unknown as PrismaService;
    await expect(new PositionLevelService(prisma).requireLevel(1n, 70)).resolves.toMatchObject({
      authorityLevel: 70,
    });
  });

  it('현재 직책이 없거나 레벨이 부족하면 Forbidden 처리한다', async () => {
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue({
          churchPosition: { id: 2n, code: 'MEMBER', name: '성도', authority_level: 10 },
        }),
      },
    } as unknown as PrismaService;
    await expect(new PositionLevelService(prisma).requireLevel(1n, 80)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it.each([0, 1.5, 101])('잘못된 최소 레벨 %p를 DB 조회 전에 거부한다', async (level) => {
    const prisma = { user: { findFirst: jest.fn() } } as unknown as PrismaService;
    await expect(new PositionLevelService(prisma).requireLevel(1n, level)).rejects.toThrow(
      RangeError,
    );
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('DB 오류를 권한 없음으로 숨기지 않는다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const prisma = {
      user: { findFirst: jest.fn().mockRejectedValue(error) },
    } as unknown as PrismaService;
    await expect(new PositionLevelService(prisma).requireLevel(1n, 10)).rejects.toBe(error);
  });
});
