import type { AuthPrincipal } from '@/identity/auth';

import type { PracticeQueryService } from './practice-query.service';
import type { PracticeRoomCloseService } from './practice-room-close.service';
import type { PracticeRoomService } from './practice-room.service';
import type { PracticeSetlistSyncService } from './practice-setlist-sync.service';
import { PracticeRoomsController } from './practice-rooms.controller';

describe('PracticeRoomsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<PracticeQueryService>;
    rooms?: Partial<PracticeRoomService>;
    sync?: Partial<PracticeSetlistSyncService>;
    close?: Partial<PracticeRoomCloseService>;
  } = {}) {
    return new PracticeRoomsController(
      {
        getRoom: jest.fn().mockResolvedValue({ id: '3' }),
        ...overrides.query,
      } as PracticeQueryService,
      {
        open: jest.fn().mockResolvedValue({ id: 3n }),
        ...overrides.rooms,
      } as PracticeRoomService,
      {
        preview: jest.fn().mockResolvedValue([]),
        import: jest.fn().mockResolvedValue({ added: 0, removed: 0, restored: 0, changed: 0 }),
        ...overrides.sync,
      } as PracticeSetlistSyncService,
      {
        close: jest.fn().mockResolvedValue({
          practiceRoomId: 3n,
          closedAt: new Date('2026-08-06T10:00:00.000Z'),
          requestedFinalCount: 1,
          skippedWithoutScoreCount: 0,
        }),
        ...overrides.close,
      } as PracticeRoomCloseService,
    );
  }

  it('create는 콘티 XOR와 이전 연습 선택을 넘긴다', async () => {
    const open = jest.fn().mockResolvedValue({ id: 3n });
    await controller({ rooms: { open } }).create(principal, {
      praise_setlist_id: '9',
      previous_practice_choices: [
        {
          praise_setlist_item_id: '1',
          previous_version_id: '77',
        },
      ],
    });
    expect(open).toHaveBeenCalledWith({
      actorUserId: 11n,
      praiseSetlistId: 9n,
      choirSetlistId: undefined,
      previousPracticeChoices: [
        {
          praiseSetlistItemId: 1n,
          choirSetlistPieceId: undefined,
          previousVersionId: 77n,
        },
      ],
    });
  });

  it('미리보기는 expected_change_count를 붙인다', async () => {
    const preview = jest.fn().mockResolvedValue([
      {
        changeType: 'ADDED',
        practiceRoomItemId: null,
        praiseSetlistItemId: 1n,
        choirSetlistPieceId: null,
        title: '새곡',
      },
    ]);
    await expect(
      controller({ sync: { preview } }).previewChanges(principal, { id: '3' }),
    ).resolves.toEqual({
      changes: [
        {
          change_type: 'ADDED',
          practice_room_item_id: null,
          praise_setlist_item_id: '1',
          choir_setlist_piece_id: null,
          title: '새곡',
        },
      ],
      expected_change_count: 1,
    });
  });

  it('close는 응답을 직렬화한다', async () => {
    await expect(controller().close(principal, { id: '3' })).resolves.toEqual({
      practice_room_id: '3',
      closed_at: '2026-08-06T10:00:00.000Z',
      requested_final_count: 1,
      skipped_without_score_count: 0,
    });
  });
});
