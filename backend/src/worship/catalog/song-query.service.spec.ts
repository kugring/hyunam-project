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
      praiseSetlistItem: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      ...prisma,
    } as never);
  }

  it('목록은 id desc 커서다', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 3n,
        title: 'A',
        artist: null,
        default_key: null,
        tags: ['praise'],
        note: null,
        deleted_at: null,
      },
      {
        id: 2n,
        title: 'B',
        artist: null,
        default_key: null,
        tags: null,
        note: null,
        deleted_at: null,
      },
    ]);
    const query = service({
      song: { findMany, findFirst: jest.fn() },
    });
    const page = await query.listSongs({ limit: 1 });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['3']));
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: null }),
      }),
    );
  });

  it('status 기본은 ACTIVE이고 ARCHIVED는 deleted_at not null이다', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const query = service({ song: { findMany, findFirst: jest.fn() } });

    await query.listSongs({});
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ deleted_at: null }) }),
    );

    await query.listSongs({ status: 'ARCHIVED' });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: { not: null } }),
      }),
    );
  });

  it('tag·q·status·cursor를 AND로 조합한다', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const query = service({ song: { findMany, findFirst: jest.fn() } });
    await query.listSongs({
      q: '은혜',
      status: 'ACTIVE',
      tag: 'praise',
      cursor: encodeCursor(['9']),
      limit: 10,
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deleted_at: null,
          id: { lt: 9n },
          tags: { array_contains: 'praise' },
          OR: [{ title: { contains: '은혜' } }, { artist: { contains: '은혜' } }],
        }),
      }),
    );
  });

  it('사용 이력을 페이지 단위 단일 조회로 붙인다', async () => {
    const usageFindMany = jest.fn().mockResolvedValue([
      {
        song_id: 3n,
        praiseSetlist: { service_date: new Date('2026-07-01T00:00:00.000Z') },
      },
      {
        song_id: 3n,
        praiseSetlist: { service_date: new Date('2026-08-01T00:00:00.000Z') },
      },
    ]);
    const query = service({
      song: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 3n,
            title: 'A',
            artist: null,
            default_key: null,
            tags: null,
            note: null,
            deleted_at: null,
          },
          {
            id: 2n,
            title: 'B',
            artist: null,
            default_key: null,
            tags: null,
            note: null,
            deleted_at: null,
          },
        ]),
        findFirst: jest.fn(),
      },
      praiseSetlistItem: { findMany: usageFindMany },
    });

    const page = await query.listSongs({ limit: 10 });
    expect(usageFindMany).toHaveBeenCalledTimes(1);
    expect(usageFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          song_id: { in: [3n, 2n] },
          deleted_at: null,
          praiseSetlist: { deleted_at: null },
        }),
      }),
    );
    expect(page.items[0]).toMatchObject({
      id: '3',
      last_scheduled_at: '2026-08-01',
      setlist_use_count: 2,
    });
    expect(page.items[1]).toMatchObject({
      id: '2',
      last_scheduled_at: null,
      setlist_use_count: 0,
    });
  });

  it('태그 사전은 활성 곡만 모아 가나다 정렬한다', async () => {
    const query = service({
      song: {
        findMany: jest.fn().mockResolvedValue([
          { tags: ['찬양', 'praise'] },
          { tags: ['praise', '은혜'] },
          { tags: null },
        ]),
        findFirst: jest.fn(),
      },
    });
    const tags = await query.listSongTags();
    expect(new Set(tags)).toEqual(new Set(['praise', '은혜', '찬양']));
    expect(tags).toEqual([...tags].sort((left, right) => left.localeCompare(right, 'ko')));
  });

  it('없는 곡은 404이다', async () => {
    await expect(service().getSong(9n)).rejects.toBeInstanceOf(NotFoundException);
  });
});
