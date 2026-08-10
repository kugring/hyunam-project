import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

import type { PrismaService } from '@/common/database';
import type { PositionLevelService } from '@/identity/positions';

import { UserProfileService } from './user-profile.service';
import type { UserQueryService } from './user-query.service';

describe('UserProfileService', () => {
  const summary = {
    id: '41',
    name: '홍길동',
    nickname: '길동',
    email: null,
    phone: '010',
    position: { id: '2', code: 'MEMBER', name: '성도', authority_level: 10 },
  };

  function harness(overrides: {
    level?: number | null;
    user?: unknown;
    position?: unknown;
  } = {}) {
    const positionLevelService = {
      currentPosition: jest.fn().mockResolvedValue(
        overrides.level === null || overrides.level === undefined
          ? overrides.level === null
            ? null
            : { authorityLevel: 10 }
          : { authorityLevel: overrides.level },
      ),
    } as unknown as PositionLevelService;

    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue(overrides.user === undefined ? { id: 41n } : overrides.user),
        update: jest.fn().mockResolvedValue({}),
      },
      churchPosition: {
        findFirst: jest
          .fn()
          .mockResolvedValue(overrides.position === undefined ? { id: 3n } : overrides.position),
      },
    } as unknown as PrismaService;

    const userQueryService = {
      getUser: jest.fn().mockResolvedValue(summary),
    } as unknown as UserQueryService;

    return {
      service: new UserProfileService(prisma, positionLevelService, userQueryService),
      prisma,
      userQueryService,
      positionLevelService,
    };
  }

  it('본인은 name·nickname·phone만 수정한다', async () => {
    const { service, prisma } = harness({ level: 10 });
    await service.patchUser(41n, 41n, { name: '김철수', phone: null });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 41n },
      data: { name: '김철수', phone_number: null },
    });
  });

  it('본인이 position_id를 바꾸면 403이다', async () => {
    const { service } = harness({ level: 10 });
    await expect(
      service.patchUser(41n, 41n, { position_id: '3' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('레벨 80은 타인 프로필을 수정한다', async () => {
    const { service, prisma } = harness({ level: 80 });
    await service.patchUser(1n, 41n, { nickname: '새닉' });
    expect(prisma.user.update).toHaveBeenCalled();
  });

  it('레벨 100만 직책을 바꾼다', async () => {
    const { service, prisma } = harness({ level: 100 });
    await service.patchUser(1n, 41n, { position_id: '3' });
    expect(prisma.churchPosition.findFirst).toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 41n },
      data: { position_id: 3n },
    });
  });

  it('빈 PATCH는 400이다', async () => {
    const { service } = harness({ level: 80 });
    await expect(service.patchUser(1n, 41n, {})).rejects.toBeInstanceOf(BadRequestException);
  });

  it('없는 사용자는 404이다', async () => {
    const { service } = harness({ level: 80, user: null });
    await expect(
      service.patchUser(1n, 41n, { name: 'A' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('레벨 부족 타인은 403이다', async () => {
    const { service } = harness({ level: 10 });
    await expect(
      service.patchUser(1n, 41n, { name: 'A' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
