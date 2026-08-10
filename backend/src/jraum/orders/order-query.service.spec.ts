import { NotFoundException } from '@nestjs/common';
import { CafeOrderStatus, CashOrderRequestStatus, PaymentMethod } from '@prisma/client';

import { OrderNotFoundError } from './order.errors';
import { OrderQueryService } from './order-query.service';

describe('OrderQueryService', () => {
  it('getOrder는 없으면 NotFoundException', async () => {
    const service = new OrderQueryService({
      cafeOrder: { findFirst: jest.fn().mockResolvedValue(null) },
    } as never);
    await expect(service.getOrder(1n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('getReorderItems는 같은 계정 POINT 주문 품목을 만든다', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 9n,
      items: [
        {
          id: 1n,
          menu_id: 31n,
          quantity: 2,
          options: [{ option_id: 51n }, { option_id: null }],
        },
      ],
    });
    const service = new OrderQueryService({
      cafeOrder: { findFirst },
    } as never);

    await expect(service.getReorderItems(9n, 7n)).resolves.toEqual([
      {
        clientLineId: 'reorder-1',
        menuId: 31n,
        quantity: 2,
        optionIds: [51n],
      },
    ]);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 9n,
          cafe_account_id: 7n,
          payment_method: PaymentMethod.POINT,
        }),
      }),
    );
  });

  it('getReorderItems는 없으면 OrderNotFoundError', async () => {
    const service = new OrderQueryService({
      cafeOrder: { findFirst: jest.fn().mockResolvedValue(null) },
    } as never);
    await expect(service.getReorderItems(9n, 7n)).rejects.toBeInstanceOf(OrderNotFoundError);
  });

  it('listCashRequests는 WAITING만 조회한다', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new OrderQueryService({
      cashOrderRequest: { findMany },
    } as never);

    await service.listCashRequests({ limit: 20 });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: CashOrderRequestStatus.WAITING,
          deleted_at: null,
        }),
      }),
    );
  });

  it('listOrders는 status 필터를 넘긴다', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new OrderQueryService({
      cafeOrder: { findMany },
    } as never);

    await service.listOrders({ status: CafeOrderStatus.WAITING, limit: 10 });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: CafeOrderStatus.WAITING,
          deleted_at: null,
        }),
      }),
    );
  });
});
