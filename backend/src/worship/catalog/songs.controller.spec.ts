import type { AuthPrincipal } from '@/identity/auth';

import type { SongQueryService } from './song-query.service';
import type { SongService } from './song.service';
import { SongsController } from './songs.controller';

describe('SongsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<SongQueryService>;
    lifecycle?: Partial<SongService>;
  } = {}) {
    return new SongsController(
      {
        listSongs: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        listSongTags: jest.fn().mockResolvedValue(['a']),
        getSong: jest.fn().mockResolvedValue({
          id: '5',
          title: '곡',
          artist: null,
          default_key: null,
          tags: null,
          note: null,
          deleted_at: null,
          last_scheduled_at: null,
          setlist_use_count: 0,
        }),
        ...overrides.query,
      } as SongQueryService,
      {
        create: jest.fn().mockResolvedValue({ id: 5n }),
        update: jest.fn().mockResolvedValue({ id: 5n }),
        archive: jest.fn().mockResolvedValue({ id: 5n }),
        restore: jest.fn().mockResolvedValue({ id: 5n }),
        ...overrides.lifecycle,
      } as SongService,
    );
  }

  it('create는 tags를 lifecycle에 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({ id: 5n });
    await controller({ lifecycle: { create } }).create(principal, {
      title: '곡',
      tags: ['a'],
      default_key: 'G',
    });
    expect(create).toHaveBeenCalledWith({
      actorUserId: 11n,
      title: '곡',
      artist: undefined,
      defaultKey: 'G',
      tags: ['a'],
      note: undefined,
    });
  });

  it('목록은 status·tag를 쿼리 서비스에 넘긴다', async () => {
    const listSongs = jest.fn().mockResolvedValue({ items: [], page_info: {} });
    await controller({ query: { listSongs } }).list({
      status: 'ARCHIVED',
      tag: 'praise',
      q: '은혜',
    });
    expect(listSongs).toHaveBeenCalledWith({
      q: '은혜',
      status: 'ARCHIVED',
      tag: 'praise',
      cursor: undefined,
      limit: undefined,
    });
  });

  it('tags 사전을 반환한다', async () => {
    await expect(controller().listTags()).resolves.toEqual(['a']);
  });

  it('삭제는 deleted를 반환한다', async () => {
    await expect(controller().remove(principal, { id: '5' })).resolves.toEqual({
      deleted: true,
    });
  });
});
