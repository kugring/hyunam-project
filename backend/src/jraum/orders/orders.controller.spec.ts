import type { AuthPrincipal } from '@/identity/auth';

import type { PinSessionPrincipal } from '../accounts';
import type { PricingQuoteService } from '../catalog';
import type { OrderLifecycleService } from './order-lifecycle.service';
import type { OrderQueryService } from './order-query.service';
import type { PointOrderService } from './point-order.service';
import { OrdersController } from './orders.controller';

describe('OrdersController', () => {
  const pinSession = { cafeAccountId: 7n } as PinSessionPrincipal;
  const principal = { userId: 11n } as AuthPrincipal;

  it('createPointOrder는 PIN 세션 계정과 client_line_key를 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({
      orderId: 1n,
      orderNumber: 'PO-1',
      status: 'WAITING',
      subtotalAmount: 1000n,
      discountAmount: 0n,
      totalAmount: 1000n,
      ledgerTransactionId: 2n,
      replayed: false,
    });
    const controller = new OrdersController(
      {} as OrderQueryService,
      { create } as unknown as PointOrderService,
      {} as OrderLifecycleService,
      {} as PricingQuoteService,
    );

    await controller.createPointOrder(pinSession, 'idem-1', {
      items: [
        {
          client_line_key: 'L1',
          menu_id: '31',
          quantity: 2,
          option_ids: ['51'],
        },
      ],
      reordered_from_order_id: '90',
    });

    expect(create).toHaveBeenCalledWith({
      cafeAccountId: 7n,
      idempotencyKey: 'idem-1',
      items: [
        {
          clientLineId: 'L1',
          menuId: 31n,
          quantity: 2,
          optionIds: [51n],
        },
      ],
      reorderedFromOrderId: 90n,
    });
  });

  it('complete는 actor와 action을 lifecycle에 넘긴다', async () => {
    const transition = jest.fn().mockResolvedValue({
      orderId: 3n,
      statusHistoryId: 4n,
      fromStatus: 'WAITING',
      toStatus: 'COMPLETED',
      ledgerTransactionId: null,
      weeklyFreeReversalId: null,
      replayed: false,
    });
    const controller = new OrdersController(
      {} as OrderQueryService,
      {} as PointOrderService,
      { transition } as unknown as OrderLifecycleService,
      {} as PricingQuoteService,
    );

    await controller.complete(principal, { id: '3' }, 'idem-complete', {
      reason: '준비됨',
    });

    expect(transition).toHaveBeenCalledWith({
      orderId: 3n,
      actorUserId: 11n,
      action: 'COMPLETE',
      idempotencyKey: 'idem-complete',
      reason: '준비됨',
    });
  });

  it('reorder는 원주문 품목과 reorderedFromOrderId로 create한다', async () => {
    const getReorderItems = jest.fn().mockResolvedValue([
      { clientLineId: 'reorder-1', menuId: 31n, quantity: 1, optionIds: [] },
    ]);
    const create = jest.fn().mockResolvedValue({
      orderId: 5n,
      orderNumber: 'PO-5',
      status: 'WAITING',
      subtotalAmount: 4500n,
      discountAmount: 0n,
      totalAmount: 4500n,
      ledgerTransactionId: null,
      replayed: false,
    });
    const controller = new OrdersController(
      { getReorderItems } as unknown as OrderQueryService,
      { create } as unknown as PointOrderService,
      {} as OrderLifecycleService,
      {} as PricingQuoteService,
    );

    await controller.reorder(pinSession, { id: '9' }, 'idem-reorder');

    expect(getReorderItems).toHaveBeenCalledWith(9n, 7n);
    expect(create).toHaveBeenCalledWith({
      cafeAccountId: 7n,
      idempotencyKey: 'idem-reorder',
      items: [{ clientLineId: 'reorder-1', menuId: 31n, quantity: 1, optionIds: [] }],
      reorderedFromOrderId: 9n,
    });
  });
});
