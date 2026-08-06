import type { AuthPrincipal } from '@/identity/auth';

import type { CatalogQueryService } from './catalog-query.service';
import type { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';
import { OptionGroupsController } from './option-groups.controller';

describe('OptionGroupsController', () => {
  it('삭제는 deleted를 반환한다', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    const controller = new OptionGroupsController(
      { listOptionGroups: jest.fn() } as unknown as CatalogQueryService,
      { delete: remove } as unknown as MenuCatalogLifecycleService,
    );
    await expect(
      controller.remove({ userId: 11n } as AuthPrincipal, { id: '3' }),
    ).resolves.toEqual({ deleted: true });
    expect(remove).toHaveBeenCalledWith({
      actorUserId: 11n,
      entityType: 'OPTION_GROUP',
      entityId: 3n,
    });
  });
});
