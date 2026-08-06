import type { AuthPrincipal } from '@/identity/auth';

import type { CatalogQueryService } from './catalog-query.service';
import type { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';
import { MenusController } from './menus.controller';

describe('MenusController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('create는 금액을 BigInt로 넘긴다', async () => {
    const createMenu = jest.fn().mockResolvedValue(5n);
    const getMenu = jest.fn().mockResolvedValue({ id: '5' });
    const controller = new MenusController(
      { listCategories: jest.fn(), listMenus: jest.fn(), getMenu } as unknown as CatalogQueryService,
      { createMenu } as unknown as MenuCatalogLifecycleService,
    );
    await controller.createMenu(principal, {
      category_id: '1',
      name: '아메리카노',
      base_price: '4500',
      sort_order: 1,
    });
    expect(createMenu).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 11n,
        categoryId: 1n,
        basePrice: 4500n,
      }),
    );
  });
});
