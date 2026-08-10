import type { AuthPrincipal } from '@/identity/auth';

import type { NoticeQueryService } from './notice-query.service';
import type { NoticeService } from './notice.service';
import { NoticesController } from './notices.controller';

describe('NoticesController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<NoticeQueryService>;
    notices?: Partial<NoticeService>;
  } = {}) {
    return new NoticesController(
      {
        listNotices: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getNotice: jest.fn().mockResolvedValue({ id: '1' }),
        ...overrides.query,
      } as NoticeQueryService,
      {
        create: jest.fn().mockResolvedValue({
          id: 1n,
          title: 't',
          content: 'c',
          isPinned: false,
          createdByUserId: 11n,
          createdAt: new Date('2026-08-03T09:00:00.000Z'),
          deletedAt: null,
        }),
        update: jest.fn().mockResolvedValue({
          id: 1n,
          title: 't',
          content: 'c',
          isPinned: true,
          createdByUserId: 11n,
          createdAt: new Date('2026-08-03T09:00:00.000Z'),
          deletedAt: null,
        }),
        archive: jest.fn().mockResolvedValue({}),
        restore: jest.fn().mockResolvedValue({
          id: 1n,
          title: 't',
          content: 'c',
          isPinned: false,
          createdByUserId: 11n,
          createdAt: new Date('2026-08-03T09:00:00.000Z'),
          deletedAt: null,
        }),
        ...overrides.notices,
      } as NoticeService,
    );
  }

  it('create는 is_pinned를 isPinned로 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 1n,
      title: 't',
      content: 'c',
      isPinned: true,
      createdByUserId: 11n,
      createdAt: new Date('2026-08-03T09:00:00.000Z'),
      deletedAt: null,
    });
    await controller({ notices: { create } }).create(principal, {
      title: 't',
      content: 'c',
      is_pinned: true,
    });
    expect(create).toHaveBeenCalledWith({
      actorUserId: 11n,
      title: 't',
      content: 'c',
      isPinned: true,
    });
  });

  it('remove는 archive를 호출한다', async () => {
    const archive = jest.fn().mockResolvedValue({});
    await expect(controller({ notices: { archive } }).remove(principal, { id: '4' })).resolves.toEqual(
      { deleted: true },
    );
    expect(archive).toHaveBeenCalledWith({ actorUserId: 11n, noticeId: 4n });
  });
});
