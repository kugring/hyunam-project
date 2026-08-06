import type { AuthPrincipal } from '@/identity/auth';

import type { ChurchPositionLifecycleService } from './church-position-lifecycle.service';
import { ChurchPositionsController } from './church-positions.controller';

describe('ChurchPositionsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(lifecycle: Partial<ChurchPositionLifecycleService> = {}) {
    return new ChurchPositionsController({
      listPositions: jest.fn().mockResolvedValue({ items: [] }),
      createPosition: jest.fn().mockResolvedValue({ id: '1' }),
      patchPosition: jest.fn().mockResolvedValue({ id: '1' }),
      deletePosition: jest.fn().mockResolvedValue(undefined),
      restorePosition: jest.fn().mockResolvedValue({ id: '1' }),
      ...lifecycle,
    } as ChurchPositionLifecycleService);
  }

  it('list는 lifecycle 목록을 호출한다', async () => {
    const listPositions = jest.fn().mockResolvedValue({ items: [] });
    await controller({ listPositions }).list();
    expect(listPositions).toHaveBeenCalled();
  });

  it('create는 actor와 body를 넘긴다', async () => {
    const createPosition = jest.fn().mockResolvedValue({ id: '1' });
    const body = { code: 'STAFF', name: '스태프', authority_level: 40, display_order: 9 };
    await controller({ createPosition }).create(principal, body);
    expect(createPosition).toHaveBeenCalledWith(11n, body);
  });

  it('remove는 id를 bigint로 변환한다', async () => {
    const deletePosition = jest.fn().mockResolvedValue(undefined);
    await expect(controller({ deletePosition }).remove(principal, { id: '3' })).resolves.toEqual({
      deleted: true,
    });
    expect(deletePosition).toHaveBeenCalledWith(11n, 3n);
  });
});
