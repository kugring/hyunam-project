import type { PrismaService } from '@/common/database';
import { encodeCursor } from '@/common/http';

import { CommunityPostQueryService } from './community-post-query.service';
const FIXED_AT = new Date('2026-08-03T09:00:00.000Z');

describe('CommunityPostQueryService', () => {
  it('목록은 id 내림차순 cursor 페이지를 만든다', async () => {
    const rows = [
      { id: 3n, title: 'A', content: 'a', author_user_id: 1n, created_at: FIXED_AT, author: { name: '이수진', nickname: '수진' } },
      { id: 2n, title: 'B', content: 'b', author_user_id: 1n, created_at: FIXED_AT, author: { name: '이수진', nickname: '수진' } },
      { id: 1n, title: 'C', content: 'c', author_user_id: 1n, created_at: FIXED_AT, author: { name: '이수진', nickname: '수진' } },
    ];
    const prisma = { communityPost: { findMany: jest.fn().mockResolvedValue(rows) } };
    const page = await new CommunityPostQueryService(
      prisma as unknown as PrismaService,
    ).listPosts({ limit: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.page_info.next_cursor).toBe(encodeCursor(['2']));
  });
});
