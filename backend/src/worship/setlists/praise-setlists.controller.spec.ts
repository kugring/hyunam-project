import type { AuthPrincipal } from '@/identity/auth';

import {
  PraiseSetlistItemsController,
  PraiseSetlistsController,
  PraiseSetlistsNestedController,
} from './praise-setlists.controller';
import type { PraiseSetlistItemService } from './praise-setlist-item.service';
import type { PraiseSetlistService } from './praise-setlist.service';
import type { WorshipSetlistQueryService } from './worship-setlist-query.service';

describe('PraiseSetlists controllers', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('중첩 생성은 praiseId·serviceDate를 lifecycle에 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({ id: 5n });
    const getPraiseSetlist = jest.fn().mockResolvedValue({ id: '5', items: [] });
    await new PraiseSetlistsNestedController(
      { getPraiseSetlist } as unknown as WorshipSetlistQueryService,
      { create } as unknown as PraiseSetlistService,
    ).create(principal, { id: '1' }, {
      title: '콘티',
      service_date: '2026-08-06',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 11n,
        praiseId: 1n,
        title: '콘티',
        serviceDate: new Date('2026-08-06T00:00:00.000Z'),
      }),
    );
  });

  it('보관은 archive를 호출한다', async () => {
    const archive = jest.fn().mockResolvedValue({});
    await expect(
      new PraiseSetlistsController(
        {} as WorshipSetlistQueryService,
        { archive } as unknown as PraiseSetlistService,
        {} as PraiseSetlistItemService,
      ).remove(principal, { id: '5' }),
    ).resolves.toEqual({ deleted: true });
    expect(archive).toHaveBeenCalledWith({ actorUserId: 11n, praiseSetlistId: 5n });
  });

  it('곡 추가는 song_id를 넘긴다', async () => {
    const add = jest.fn().mockResolvedValue({ id: 9n });
    const getPraiseSetlistItem = jest.fn().mockResolvedValue({ id: '9' });
    await new PraiseSetlistsController(
      { getPraiseSetlistItem } as unknown as WorshipSetlistQueryService,
      {} as PraiseSetlistService,
      { add } as unknown as PraiseSetlistItemService,
    ).addItem(principal, { id: '5' }, { song_id: '41', sort_order: 1 });
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        praiseSetlistId: 5n,
        songId: 41n,
        sortOrder: 1,
      }),
    );
  });

  it('곡 복원은 itemId를 넘긴다', async () => {
    const restore = jest.fn().mockResolvedValue({});
    const getPraiseSetlistItem = jest.fn().mockResolvedValue({ id: '9' });
    await new PraiseSetlistItemsController(
      { getPraiseSetlistItem } as unknown as WorshipSetlistQueryService,
      { restore } as unknown as PraiseSetlistItemService,
    ).restore(principal, { id: '9' });
    expect(restore).toHaveBeenCalledWith({
      actorUserId: 11n,
      praiseSetlistItemId: 9n,
    });
  });

  it('재배열은 ordered_ids·expected_item_count를 넘긴다', async () => {
    const reorder = jest.fn().mockResolvedValue(undefined);
    const getPraiseSetlist = jest.fn().mockResolvedValue({ id: '5', items: [] });
    await new PraiseSetlistsController(
      { getPraiseSetlist } as unknown as WorshipSetlistQueryService,
      {} as PraiseSetlistService,
      { reorder } as unknown as PraiseSetlistItemService,
    ).reorderItems(principal, { id: '5' }, {
      ordered_ids: ['3', '1', '2'],
      expected_item_count: 3,
    });
    expect(reorder).toHaveBeenCalledWith({
      actorUserId: 11n,
      praiseSetlistId: 5n,
      orderedIds: [3n, 1n, 2n],
      expectedItemCount: 3,
    });
  });
});
