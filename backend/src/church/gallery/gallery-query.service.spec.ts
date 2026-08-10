import { NotFoundException } from '@nestjs/common';

import type { PrismaService } from '@/common/database';

import { GalleryQueryService } from './gallery-query.service';

describe('GalleryQueryService', () => {
  it('상세에 활성 사진을 정렬해 붙인다', async () => {
    const prisma = {
      gallery: {
        findFirst: jest.fn().mockResolvedValue({
          id: 5n,
          title: '앨범',
          description: null,
          event_start_date: null,
          event_end_date: null,
          _count: { photos: 0 },
          cover_photo_id: 2n,
          created_by_user_id: 1n,
        }),
      },
      photo: {
        findMany: jest.fn().mockResolvedValue([
          { id: 2n, file_id: 20n, caption: '커버', sort_order: 0 },
          { id: 3n, file_id: 30n, caption: null, sort_order: 1 },
        ]),
      },
    };
    const detail = await new GalleryQueryService(prisma as unknown as PrismaService).getGallery(5n);
    expect(detail.photos).toHaveLength(2);
    expect(detail.cover_photo_id).toBe('2');
    expect(prisma.photo.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('없는 갤러리는 404이다', async () => {
    const prisma = {
      gallery: { findFirst: jest.fn().mockResolvedValue(null) },
      photo: { findMany: jest.fn() },
    };
    await expect(
      new GalleryQueryService(prisma as unknown as PrismaService).getGallery(1n),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
