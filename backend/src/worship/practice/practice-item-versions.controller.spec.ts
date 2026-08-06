import type { AuthPrincipal } from '@/identity/auth';

import { PracticeItemVersionsController } from './practice-item-versions.controller';
import type { PracticeQueryService } from './practice-query.service';
import type { PracticeRenderService } from './practice-render.service';

describe('PracticeItemVersionsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('합성 요청은 accepted를 반환한다', async () => {
    const requestIntermediate = jest.fn().mockResolvedValue(undefined);
    const controller = new PracticeItemVersionsController(
      {
        listAnnotations: jest.fn(),
        listRenders: jest.fn(),
      } as unknown as PracticeQueryService,
      { requestIntermediate } as unknown as PracticeRenderService,
    );
    await expect(controller.requestRender(principal, { id: '5' })).resolves.toEqual({
      accepted: true,
    });
    expect(requestIntermediate).toHaveBeenCalledWith({
      actorUserId: 11n,
      practiceItemVersionId: 5n,
    });
  });
});
