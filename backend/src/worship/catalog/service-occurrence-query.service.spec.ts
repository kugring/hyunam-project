import { NotFoundException } from '@nestjs/common';

import { encodeCursor } from '@/common/http';

import { ServiceOccurrenceQueryService } from './service-occurrence-query.service';

describe('ServiceOccurrenceQueryService', () => {
  function service(prisma: Record<string, unknown> = {}) {
    return new ServiceOccurrenceQueryService({
      serviceOccurrence: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      ...prisma,
    } as never);
  }

  it('목록은 starts_at·id 커서를 쓴다', async () => {
    const startsAt = new Date('2026-08-06T10:00:00.000Z');
    const query = service({
      serviceOccurrence: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 2n,
            title: '주일',
            service_type: null,
            starts_at: startsAt,
            location: null,
          },
          {
            id: 1n,
            title: '수요',
            service_type: null,
            starts_at: new Date('2026-08-05T10:00:00.000Z'),
            location: null,
          },
        ]),
        findFirst: jest.fn(),
      },
    });
    const page = await query.listOccurrences({ limit: 1 });
    expect(page.page_info.next_cursor).toBe(
      encodeCursor([startsAt.toISOString(), '2']),
    );
  });

  it('없는 회차는 404이다', async () => {
    await expect(service().getOccurrence(9n)).rejects.toBeInstanceOf(NotFoundException);
  });
});
