import type { AuthPrincipal } from '@/identity/auth';

import type { CatalogQueryService } from './catalog-query.service';
import type { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';
import { OptionsController } from './options.controller';

describe('OptionsController', () => {
  it('옵션을 생성한다', async () => {
    const createOption = jest.fn().mockResolvedValue(8n);
    const getOption = jest.fn().mockResolvedValue({ id: '8' });
    const controller = new OptionsController(
      { getOption } as unknown as CatalogQueryService,
      { createOption } as unknown as MenuCatalogLifecycleService,
    );
    await controller.create({ userId: 11n } as AuthPrincipal, {
      option_group_id: '2',
      name: '샷 추가',
      additional_price: '500',
      is_default: false,
      sort_order: 1,
    });
    expect(createOption).toHaveBeenCalledWith({
      actorUserId: 11n,
      optionGroupId: 2n,
      name: '샷 추가',
      additionalPrice: 500n,
      isDefault: false,
      sortOrder: 1,
    });
  });
});
