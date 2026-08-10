import type { AuthPrincipal } from '@/identity/auth';

import { CommunityController } from './community.controller';
import type { CommunityPostQueryService } from './community-post-query.service';
import type { CommunityPostService } from './community-post.service';

describe('CommunityController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<CommunityPostQueryService>;
    posts?: Partial<CommunityPostService>;
  } = {}) {
    return new CommunityController(
      {
        listPosts: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        ...overrides.query,
      } as CommunityPostQueryService,
      {
        create: jest.fn().mockResolvedValue({
          id: 1n,
          title: 't',
          content: 'c',
          authorUserId: 11n,
          createdAt: new Date('2026-08-03T09:00:00.000Z'),
          deletedAt: null,
        }),
        update: jest.fn().mockResolvedValue({
          id: 1n,
          title: 't',
          content: 'c',
          authorUserId: 11n,
          createdAt: new Date('2026-08-03T09:00:00.000Z'),
          deletedAt: null,
        }),
        archive: jest.fn().mockResolvedValue({}),
        ...overrides.posts,
      } as CommunityPostService,
    );
  }

  it('create는 JWT actor로 글을 만든다', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 1n,
      title: 't',
      content: 'c',
      authorUserId: 11n,
      createdAt: new Date('2026-08-03T09:00:00.000Z'),
      deletedAt: null,
    });
    await controller({ posts: { create } }).create(principal, { title: 't', content: 'c' });
    expect(create).toHaveBeenCalledWith({
      actorUserId: 11n,
      title: 't',
      content: 'c',
    });
  });

  it('list는 공개 조회 서비스를 호출한다', async () => {
    const listPosts = jest.fn().mockResolvedValue({ items: [] });
    await controller({ query: { listPosts } }).list({ limit: 10 });
    expect(listPosts).toHaveBeenCalledWith({ cursor: undefined, limit: 10 });
  });
});
