import type { AuthPrincipal } from '@/identity/auth';

import {
  ChoirSetlistPiecesController,
  ChoirSetlistsController,
  ChoirSetlistsNestedController,
} from './choir-setlists.controller';
import type { ChoirSetlistPieceService } from './choir-setlist-piece.service';
import type { ChoirSetlistService } from './choir-setlist.service';
import type { WorshipSetlistQueryService } from './worship-setlist-query.service';

describe('ChoirSetlists controllers', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('중첩 생성은 choirId를 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({ id: 7n });
    const getChoirSetlist = jest.fn().mockResolvedValue({ id: '7', pieces: [] });
    await new ChoirSetlistsNestedController(
      { getChoirSetlist } as unknown as WorshipSetlistQueryService,
      { create } as unknown as ChoirSetlistService,
    ).create(principal, { id: '3' }, {
      title: '성가',
      service_date: '2026-08-06',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ actorUserId: 11n, choirId: 3n, title: '성가' }),
    );
  });

  it('곡목 추가는 title·sort_order를 넘긴다', async () => {
    const add = jest.fn().mockResolvedValue({ id: 4n });
    const getChoirSetlistPiece = jest.fn().mockResolvedValue({ id: '4' });
    await new ChoirSetlistsController(
      { getChoirSetlistPiece } as unknown as WorshipSetlistQueryService,
      {} as ChoirSetlistService,
      { add } as unknown as ChoirSetlistPieceService,
    ).addPiece(principal, { id: '7' }, { title: '곡목', sort_order: 2 });
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        choirSetlistId: 7n,
        title: '곡목',
        sortOrder: 2,
      }),
    );
  });

  it('곡목 보관은 archive를 호출한다', async () => {
    const archive = jest.fn().mockResolvedValue({});
    await expect(
      new ChoirSetlistPiecesController(
        {} as WorshipSetlistQueryService,
        { archive } as unknown as ChoirSetlistPieceService,
      ).remove(principal, { id: '4' }),
    ).resolves.toEqual({ deleted: true });
  });

  it('재배열은 pieces/reorder로 lifecycle에 넘긴다', async () => {
    const reorder = jest.fn().mockResolvedValue(undefined);
    const getChoirSetlist = jest.fn().mockResolvedValue({ id: '7', pieces: [] });
    await new ChoirSetlistsController(
      { getChoirSetlist } as unknown as WorshipSetlistQueryService,
      {} as ChoirSetlistService,
      { reorder } as unknown as ChoirSetlistPieceService,
    ).reorderPieces(principal, { id: '7' }, {
      ordered_ids: ['4', '5'],
      expected_item_count: 2,
    });
    expect(reorder).toHaveBeenCalledWith({
      actorUserId: 11n,
      choirSetlistId: 7n,
      orderedIds: [4n, 5n],
      expectedItemCount: 2,
    });
  });
});
