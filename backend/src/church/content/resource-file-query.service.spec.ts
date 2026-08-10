import type { PrismaService } from '@/common/database';
import { encodeCursor } from '@/common/http';

import { ResourceFileQueryService } from './resource-file-query.service';

describe('ResourceFileQueryService', () => {
  it('cursor 페이지를 만든다', async () => {
    const rows = [
      {
        id: 3n,
        title: 'A',
        description: null,
        category: '악보',
        file_id: 1n,
        created_by_user_id: 1n,
        created_at: new Date('2026-06-01T09:00:00.000Z'),
        file: { original_name: 'guide.pdf', size: 12345n },
      },
      {
        id: 2n,
        title: 'B',
        description: null,
        category: '악보',
        file_id: 1n,
        created_by_user_id: 1n,
        created_at: new Date('2026-06-01T09:00:00.000Z'),
        file: { original_name: 'guide.pdf', size: 12345n },
      },
      {
        id: 1n,
        title: 'C',
        description: null,
        category: '악보',
        file_id: 1n,
        created_by_user_id: 1n,
        created_at: new Date('2026-06-01T09:00:00.000Z'),
        file: { original_name: 'guide.pdf', size: 12345n },
      },
    ];
    const prisma = { resourceFile: { findMany: jest.fn().mockResolvedValue(rows) } };
    const page = await new ResourceFileQueryService(
      prisma as unknown as PrismaService,
    ).listResources({ limit: 2, category: '악보' });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['2']));
    expect(prisma.resourceFile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ category: '악보', deleted_at: null }),
      }),
    );
  });
});
