import { NotFoundException } from '@nestjs/common';

import { PracticeQueryService } from './practice-query.service';

describe('PracticeQueryService', () => {
  function service(prisma: Record<string, unknown> = {}) {
    return new PracticeQueryService({
      practiceRoom: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      practiceRender: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      practiceAnnotation: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      practiceItemVersion: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      praiseMember: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      choirMember: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({})),
      ...prisma,
    } as never);
  }

  it('없는 방은 404이다', async () => {
    await expect(service().getRoom(9n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('주석 목록은 버전 없으면 404이다', async () => {
    await expect(service().listAnnotations(9n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('합성 목록은 버전 기준으로 조회한다', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 1n,
        practice_item_version_id: 5n,
        file_id: 2n,
        render_type: 'INTERMEDIATE',
        requested_by_user_id: null,
      },
    ]);
    const query = service({
      practiceItemVersion: {
        findFirst: jest.fn().mockResolvedValue({ id: 5n }),
      },
      practiceRender: { findMany },
    });
    await expect(query.listRenders(5n)).resolves.toEqual([
      {
        id: '1',
        practice_item_version_id: '5',
        file_id: '2',
        render_type: 'INTERMEDIATE',
        requested_by_user_id: null,
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { practice_item_version_id: 5n, deleted_at: null },
      }),
    );
  });
});
