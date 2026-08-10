import { NotFoundException } from '@nestjs/common';
import { ChurchMediaType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { ChurchMediaQueryService } from './church-media-query.service';

describe('ChurchMediaQueryService', () => {
  it('상세가 없으면 404이다', async () => {
    const prisma = { churchMedia: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(
      new ChurchMediaQueryService(prisma as unknown as PrismaService).getMedia(9n),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('목록 항목을 snake_case로 변환한다', async () => {
    const prisma = {
      churchMedia: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 1n,
            media_type: ChurchMediaType.SERMON,
            title: '설교',
            description: null,
            service_date: new Date('2026-08-03T00:00:00.000Z'),
            source_type: 'YOUTUBE_LINK',
            external_url: 'https://youtu.be/x',
            file_id: null,
            preacher_user_id: null,
            preacher_name: null,
            preacher: null,
            created_by_user_id: 11n,
          },
        ]),
      },
    };
    const page = await new ChurchMediaQueryService(
      prisma as unknown as PrismaService,
    ).listMedia({});
    expect(page.items[0]).toMatchObject({
      id: '1',
      service_date: '2026-08-03',
      file_id: null,
      preacher_user_id: null,
      preacher_name: null,
      created_by_user_id: '11',
    });
  });
});
