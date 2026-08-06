import { Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PositionLevelService } from '@/identity/positions/position-level.service';

import { ChurchPositionConflictError, ChurchPositionInputError } from './church-position.errors';
import { ChurchPositionLifecycleService } from './church-position-lifecycle.service';

describe('ChurchPositionLifecycleService', () => {
  const positionLevelService = {
    requireLevel: jest.fn().mockResolvedValue({ authorityLevel: 100 }),
  } as unknown as PositionLevelService;

  function service(prisma: object) {
    return new ChurchPositionLifecycleService(prisma as PrismaService, positionLevelService);
  }

  beforeEach(() => {
    (positionLevelService.requireLevel as jest.Mock).mockClear();
  });

  it('목록은 display_order로 정렬된 활성 직책을 반환한다', async () => {
    const prisma = {
      churchPosition: {
        findMany: jest.fn().mockResolvedValue([
          { id: 1n, code: 'A', name: 'A', authority_level: 10, display_order: 1 },
        ]),
      },
    };
    const result = await service(prisma).listPositions();
    expect(result.items[0]?.id).toBe('1');
    expect(positionLevelService.requireLevel).not.toHaveBeenCalled();
  });

  it('생성은 code를 대문자로 정규화한다', async () => {
    const prisma = {
      churchPosition: {
        create: jest.fn().mockResolvedValue({
          id: 9n,
          code: 'STAFF',
          name: '스태프',
          authority_level: 40,
          display_order: 9,
        }),
      },
    };
    await service(prisma).createPosition(1n, {
      code: 'staff',
      name: '스태프',
      authority_level: 40,
      display_order: 9,
    });
    expect(prisma.churchPosition.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ code: 'STAFF' }) }),
    );
  });

  it('잘못된 code는 입력 오류다', async () => {
    await expect(
      service({}).createPosition(1n, {
        code: '1BAD',
        name: 'X',
        authority_level: 10,
        display_order: 1,
      }),
    ).rejects.toBeInstanceOf(ChurchPositionInputError);
  });

  it('활성 사용자 참조 직책 삭제는 충돌이다', async () => {
    const prisma = {
      churchPosition: {
        findFirst: jest.fn().mockResolvedValue({ id: 2n }),
        updateMany: jest.fn(),
      },
      user: { count: jest.fn().mockResolvedValue(3) },
    };
    await expect(service(prisma).deletePosition(1n, 2n)).rejects.toBeInstanceOf(
      ChurchPositionConflictError,
    );
  });

  it('고유 code 충돌은 Conflict로 변환한다', async () => {
    const prisma = {
      churchPosition: {
        create: jest.fn().mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        ),
      },
    };
    await expect(
      service(prisma).createPosition(1n, {
        code: 'MEMBER',
        name: '성도',
        authority_level: 10,
        display_order: 1,
      }),
    ).rejects.toBeInstanceOf(ChurchPositionConflictError);
  });
});
