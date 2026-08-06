import { NotFoundException } from '@nestjs/common';

import { encodeCursor } from '@/common/http';

import { SongQueryService } from './song-query.service';

describe('SongQueryService', () => {
  function service(prisma: Record<string, unknown> = {}) {
    return new SongQueryService({
      song: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      ...prisma,
    } as never);
  }

  it('목록은 id desc 커서다', async () => {
    const query = service({
      song: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 3n,
            title: 'A',
            artist: null,
            default_key: null,
            tags: ['praise'],
            note: null,
          },
          {
            id: 2n,
            title: 'B',
            artist: null,
            default_key: null,
            tags: null,
            note: null,
          },
        ]),
        findFirst: jest.fn(),
      },
    });
    const page = await query.listSongs({ limit: 1 });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['3']));
  });

  it('없는 곡은 404이다', async () => {
    await expect(service().getSong(9n)).rejects.toBeInstanceOf(NotFoundException);
  });
});
