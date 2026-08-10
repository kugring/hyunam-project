import type { AuthPrincipal } from '@/identity/auth';

import type { CatalogQueryService } from './catalog-query.service';
import type { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';
import { PromotionsController } from './promotions.controller';

describe('PromotionsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('create는 starts_at을 Date로 넘긴다', async () => {
    const createPromotion = jest.fn().mockResolvedValue(3n);
    const getPromotion = jest.fn().mockResolvedValue({ id: '3' });
    const controller = new PromotionsController(
      { getPromotion, listApplicablePromotions: jest.fn() } as unknown as CatalogQueryService,
      { createPromotion } as unknown as MenuCatalogLifecycleService,
    );
    await controller.create(principal, {
      name: '주간 무료',
      promotion_type: 'WEEKLY_FREE',
      conditions: { schema_version: 1, combinability: 'EXCLUSIVE' },
      benefit: { schema_version: 1, quantity: 1 },
      starts_at: '2026-08-01T00:00:00.000Z',
      priority: 10,
    });
    expect(createPromotion).toHaveBeenCalledWith({
      actorUserId: 11n,
      name: '주간 무료',
      promotionType: 'WEEKLY_FREE',
      conditions: { schema_version: 1, combinability: 'EXCLUSIVE' },
      benefit: { schema_version: 1, quantity: 1 },
      startsAt: new Date('2026-08-01T00:00:00.000Z'),
      endsAt: undefined,
      priority: 10,
    });
  });
});
