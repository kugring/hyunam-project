import { PaymentMethod } from '@prisma/client';

import { PricingController } from './pricing.controller';
import type { PricingQuoteService } from './pricing-quote.service';

describe('PricingController', () => {
  it('quote 입력을 lifecycle 형식으로 변환한다', async () => {
    const quote = jest.fn().mockResolvedValue({
      quotedAt: new Date('2026-08-06T10:00:00.000Z'),
      weekStart: new Date('2026-08-02T15:00:00.000Z'),
      paymentMethod: PaymentMethod.CASH,
      cafeAccountId: null,
      lines: [
        {
          clientLineId: 'L1',
          menuId: 1n,
          menuName: '아메리카노',
          categoryId: 2n,
          categoryName: '커피',
          baseUnitPrice: 4000n,
          options: [],
          unitPrice: 4000n,
          quantity: 1,
          grossAmount: 4000n,
          discountAmount: 0n,
          netAmount: 4000n,
        },
      ],
      subtotalAmount: 4000n,
      discountAmount: 0n,
      totalAmount: 4000n,
      appliedPromotions: [],
    });
    const controller = new PricingController({ quote } as unknown as PricingQuoteService);
    const result = await controller.quote({
      payment_method: PaymentMethod.CASH,
      items: [
        {
          client_line_key: 'L1',
          menu_id: '1',
          quantity: 1,
          option_ids: [],
        },
      ],
    });
    expect(quote).toHaveBeenCalledWith({
      paymentMethod: PaymentMethod.CASH,
      cafeAccountId: undefined,
      items: [
        {
          clientLineId: 'L1',
          menuId: 1n,
          quantity: 1,
          optionIds: [],
        },
      ],
    });
    expect(result.total_amount).toBe('4000');
    expect(result.lines[0]?.menu_id).toBe('1');
  });
});
