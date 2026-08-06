import type { AuthPrincipal } from '@/identity/auth';

import type { PracticeItemVersionService } from './practice-item-version.service';
import type { PracticeQueryService } from './practice-query.service';
import { PracticeRoomItemsController } from './practice-room-items.controller';

describe('PracticeRoomItemsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('MANUAL_EDIT 버전을 만든다', async () => {
    const createManualEdit = jest.fn().mockResolvedValue({ id: 8n });
    const getVersion = jest.fn().mockResolvedValue({ id: '8' });
    const controller = new PracticeRoomItemsController(
      { createManualEdit } as unknown as PracticeItemVersionService,
      { getVersion } as unknown as PracticeQueryService,
    );
    await controller.createVersion(principal, { itemId: '4' }, {
      expected_current_version_id: '7',
      performance_key: 'G',
      source_file_id: null,
    });
    expect(createManualEdit).toHaveBeenCalledWith({
      actorUserId: 11n,
      practiceRoomItemId: 4n,
      expectedCurrentVersionId: 7n,
      sortOrder: undefined,
      performanceKey: 'G',
      tempoNote: undefined,
      repeatNote: undefined,
      itemNote: undefined,
      sourceFileId: null,
    });
    expect(getVersion).toHaveBeenCalledWith(8n);
  });
});
