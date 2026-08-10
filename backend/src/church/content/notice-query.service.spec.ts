import { NotFoundException } from '@nestjs/common';

import type { PrismaService } from '@/common/database';
import { encodeCursor } from '@/common/http';

import { NoticeQueryService } from './notice-query.service';
const FIXED_AT = new Date('2026-08-03T09:00:00.000Z');

describe('NoticeQueryService', () => {
  it('목록은 고정글을 앞에 두고 복합 커서를 만든다', async () => {
    const rows = [
      {
        id: 3n,
        title: 'A',
        content: 'a',
        is_pinned: true,
        created_by_user_id: 1n,
        created_at: FIXED_AT,
        createdBy: { name: '이수진', nickname: '수진' },
      },
      {
        id: 2n,
        title: 'B',
        content: 'b',
        is_pinned: false,
        created_by_user_id: 1n,
        created_at: FIXED_AT,
        createdBy: { name: '이수진', nickname: '수진' },
      },
      {
        id: 1n,
        title: 'C',
        content: 'c',
        is_pinned: false,
        created_by_user_id: 1n,
        created_at: FIXED_AT,
        createdBy: { name: '이수진', nickname: '수진' },
      },
    ];
    const prisma = { notice: { findMany: jest.fn().mockResolvedValue(rows) } };
    const page = await new NoticeQueryService(prisma as unknown as PrismaService).listNotices({
      limit: 2,
    });
    expect(page.items).toHaveLength(2);
    expect(page.page_info.next_cursor).toBe(encodeCursor(['0', '2']));
  });

  it('없는 상세는 404이다', async () => {
    const prisma = { notice: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(
      new NoticeQueryService(prisma as unknown as PrismaService).getNotice(9n),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
