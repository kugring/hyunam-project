import type { AuthPrincipal } from '@/identity/auth';

import type { CashOrderRequestService } from './cash-order-request.service';
import type { OrderQueryService } from './order-query.service';
import { CashOrderRequestsController } from './cash-order-requests.controller';

describe('CashOrderRequestsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  it('create는 call_name과 client_line_key를 서비스로 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({
      requestId: 1n,
      requestNumber: 'CR-1',
      status: 'WAITING',
      expiresAt: new Date('2026-08-06T12:00:00.000Z'),
      cafeOrderId: null,
      replayed: false,
    });
    const controller = new CashOrderRequestsController(
      { create } as unknown as CashOrderRequestService,
      {} as OrderQueryService,
    );

    await controller.create('idem-cash', {
      call_name: '현암',
      items: [
        {
          client_line_key: 'L1',
          menu_id: '31',
          quantity: 1,
          option_ids: [],
        },
      ],
    });

    expect(create).toHaveBeenCalledWith({
      callName: '현암',
      idempotencyKey: 'idem-cash',
      items: [
        {
          clientLineId: 'L1',
          menuId: 31n,
          quantity: 1,
          optionIds: [],
        },
      ],
    });
  });

  it('confirmReceipt는 keeper actor를 넘긴다', async () => {
    const resolve = jest.fn().mockResolvedValue({
      requestId: 2n,
      requestNumber: 'CR-2',
      status: 'CONFIRMED',
      expiresAt: new Date('2026-08-06T12:00:00.000Z'),
      cafeOrderId: 8n,
      replayed: false,
    });
    const controller = new CashOrderRequestsController(
      { resolve } as unknown as CashOrderRequestService,
      {} as OrderQueryService,
    );

    await controller.confirmReceipt(principal, { id: '2' }, 'idem-confirm');

    expect(resolve).toHaveBeenCalledWith({
      requestId: 2n,
      action: 'CONFIRM',
      idempotencyKey: 'idem-confirm',
      actorUserId: 11n,
    });
  });

  it('cancel은 actor 없이 CANCEL을 호출한다', async () => {
    const resolve = jest.fn().mockResolvedValue({
      requestId: 3n,
      requestNumber: 'CR-3',
      status: 'CANCELLED',
      expiresAt: new Date('2026-08-06T12:00:00.000Z'),
      cafeOrderId: null,
      replayed: false,
    });
    const controller = new CashOrderRequestsController(
      { resolve } as unknown as CashOrderRequestService,
      {} as OrderQueryService,
    );

    await controller.cancel({ id: '3' }, 'idem-cancel');

    expect(resolve).toHaveBeenCalledWith({
      requestId: 3n,
      action: 'CANCEL',
      idempotencyKey: 'idem-cancel',
    });
  });
});
