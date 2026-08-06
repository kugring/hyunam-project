import type { PrismaService } from '@/common/database';
import { encodeCursor } from '@/common/http';

import { BulletinQueryService } from './bulletin-query.service';

describe('BulletinQueryService', () => {
  it('service_date·id 복합 커서를 만든다', async () => {
    const rows = [
      {
        id: 3n,
        title: 'A',
        service_date: new Date('2026-08-03T00:00:00.000Z'),
        file_id: 1n,
        created_by_user_id: 1n,
      },
      {
        id: 2n,
        title: 'B',
        service_date: new Date('2026-08-02T00:00:00.000Z'),
        file_id: 1n,
        created_by_user_id: 1n,
      },
      {
        id: 1n,
        title: 'C',
        service_date: new Date('2026-08-01T00:00:00.000Z'),
        file_id: 1n,
        created_by_user_id: 1n,
      },
    ];
    const prisma = { bulletin: { findMany: jest.fn().mockResolvedValue(rows) } };
    const page = await new BulletinQueryService(prisma as unknown as PrismaService).listBulletins({
      limit: 2,
    });
    expect(page.items).toHaveLength(2);
    expect(page.page_info.next_cursor).toBe(encodeCursor(['2026-08-02', '2']));
  });
});
