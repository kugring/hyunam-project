import { ChurchMediaSourceType, ChurchMediaType } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import type { ChurchMediaQueryService } from './church-media-query.service';
import type { ChurchMediaService } from './church-media.service';
import { ChurchMediaController } from './church-media.controller';

describe('ChurchMediaController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<ChurchMediaQueryService>;
    media?: Partial<ChurchMediaService>;
  } = {}) {
    return new ChurchMediaController(
      {
        listMedia: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getMedia: jest.fn().mockResolvedValue({ id: '1' }),
        ...overrides.query,
      } as ChurchMediaQueryService,
      {
        create: jest.fn().mockResolvedValue({
          id: 1n,
          mediaType: ChurchMediaType.SERMON,
          title: '설교',
          description: null,
          serviceDate: new Date('2026-08-03T00:00:00.000Z'),
          sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
          externalUrl: 'https://youtu.be/x',
          fileId: null,
          preacherUserId: null,
          preacherName: null,
          createdByUserId: 11n,
          createdAt: new Date('2026-08-03T09:00:00.000Z'),
          deletedAt: null,
        }),
        update: jest.fn(),
        archive: jest.fn().mockResolvedValue({}),
        restore: jest.fn(),
        ...overrides.media,
      } as ChurchMediaService,
    );
  }

  it('create는 service_date를 Date로 변환한다', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 1n,
      mediaType: ChurchMediaType.SERMON,
      title: '설교',
      description: null,
      serviceDate: new Date('2026-08-03T00:00:00.000Z'),
      sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      externalUrl: 'https://youtu.be/x',
      fileId: null,
      preacherUserId: null,
      preacherName: null,
      createdByUserId: 11n,
      createdAt: new Date('2026-08-03T09:00:00.000Z'),
      deletedAt: null,
    });
    await controller({ media: { create } }).create(principal, {
      media_type: ChurchMediaType.SERMON,
      title: '설교',
      service_date: '2026-08-03',
      source_type: ChurchMediaSourceType.YOUTUBE_LINK,
      external_url: 'https://youtu.be/x',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 11n,
        serviceDate: new Date('2026-08-03T00:00:00.000Z'),
      }),
    );
  });
});
