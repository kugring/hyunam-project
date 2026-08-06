import type { PrismaService } from '@/common/database';
import { encodeCursor } from '@/common/http';

import { CommunityPostQueryService } from './community-post-query.service';

describe('CommunityPostQueryService', () => {
  it('목록은 id 내림차순 cursor 페이지를 만든다', async () => {
    const rows = [
      { id: 3n, title: 'A', content: 'a', author_user_id: 1n },
      { id: 2n, title: 'B', content: 'b', author_user_id: 1n },
      { id: 1n, title: 'C', content: 'c', author_user_id: 1n },
    ];
    const prisma = { communityPost: { findMany: jest.fn().mockResolvedValue(rows) } };
    const page = await new CommunityPostQueryService(
      prisma as unknown as PrismaService,
    ).listPosts({ limit: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.page_info.next_cursor).toBe(encodeCursor(['2']));
  });
});
