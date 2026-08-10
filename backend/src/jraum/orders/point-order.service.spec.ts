import { CafeOrderStatus, PaymentMethod } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { PricingQuoteService, type PricingQuote } from '../catalog';
import { InsufficientWalletBalanceError, LedgerPostingService } from '../ledger';
import {
  OrderConcurrencyError,
  OrderConflictError,
  OrderNotFoundError,
  OrderUnavailableError,
} from './order.errors';
import { PointOrderService, type CreatePointOrderInput } from './point-order.service';

const NOW = new Date('2026-08-04T03:00:00.000Z');
const WEEK_START = new Date('2026-08-02T00:00:00.000Z');

function quote(overrides: Partial<PricingQuote> = {}): PricingQuote {
  return {
    quotedAt: NOW,
    weekStart: WEEK_START,
    paymentMethod: PaymentMethod.POINT,
    cafeAccountId: 61n,
    lines: [
      {
        clientLineId: 'line-1',
        menuId: 31n,
        menuName: '아메리카노',
        categoryId: 21n,
        categoryName: '커피',
        baseUnitPrice: 4_000n,
        options: [
          {
            optionId: 51n,
            optionGroupId: 41n,
            optionGroupName: '샷',
            optionName: '샷 추가',
            additionalPrice: 500n,
          },
        ],
        unitPrice: 4_500n,
        quantity: 2,
        grossAmount: 9_000n,
        discountAmount: 1_000n,
        netAmount: 8_000n,
      },
    ],
    subtotalAmount: 9_000n,
    discountAmount: 1_000n,
    totalAmount: 8_000n,
    appliedPromotions: [
      {
        promotionId: 71n,
        promotionName: '천 원 할인',
        promotionType: 'FIXED_AMOUNT',
        amount: 1_000n,
        lineDiscounts: [{ lineId: 'line-1', amount: 1_000n }],
        conditionSummary: { combinability: 'STACKABLE', priority: 10 },
      },
    ],
    ...overrides,
  };
}

function transaction() {
  return {
    cafeAccount: {
      findFirst: jest.fn().mockResolvedValue({ id: 61n, wallet: { id: 81n } }),
    },
    cafeOrder: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue({ id: 90n }),
      create: jest.fn().mockResolvedValue({ id: 91n, order_number: 'PO-test-order' }),
    },
    cafeLedgerTransaction: { findFirst: jest.fn().mockResolvedValue(null) },
    weeklyFreeUsage: { create: jest.fn().mockResolvedValue({ id: 101n }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 111n }) },
  };
}

function harness() {
  const tx = transaction();
  const prisma = {
    cafeOrder: { findUnique: jest.fn().mockResolvedValue(null) },
    cafeLedgerTransaction: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)),
  };
  const pricing = { quoteInTransaction: jest.fn().mockResolvedValue(quote()) };
  const ledger = {
    postInTransaction: jest.fn().mockResolvedValue({
      ledgerTransactionId: 121n,
      walletId: 81n,
      balance: 12_000n,
      version: 2n,
      replayed: false,
    }),
  };
  return {
    tx,
    prisma,
    pricing,
    ledger,
    service: new PointOrderService(
      prisma as unknown as PrismaService,
      pricing as unknown as PricingQuoteService,
      ledger as unknown as LedgerPostingService,
    ),
  };
}

function input(overrides: Partial<CreatePointOrderInput> = {}): CreatePointOrderInput {
  return {
    cafeAccountId: 61n,
    idempotencyKey: 'point-order-1',
    occurredAt: NOW,
    items: [{ clientLineId: 'line-1', menuId: 31n, quantity: 2, optionIds: [51n] }],
    ...overrides,
  };
}

function existingOrder(fingerprint: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 91n,
    order_number: 'PO-test-order',
    status: CafeOrderStatus.WAITING,
    subtotal_amount: 9_000n,
    discount_amount: 1_000n,
    total_amount: 8_000n,
    idempotency_fingerprint: fingerprint,
    ...overrides,
  };
}

describe('PointOrderService', () => {
  it('견적 스냅샷·WAITING·원장 결제·Outbox를 같은 transaction에 기록한다', async () => {
    const { service, tx, pricing, ledger } = harness();

    await expect(service.create(input())).resolves.toEqual({
      orderId: 91n,
      orderNumber: 'PO-test-order',
      status: CafeOrderStatus.WAITING,
      subtotalAmount: 9_000n,
      discountAmount: 1_000n,
      totalAmount: 8_000n,
      ledgerTransactionId: 121n,
      replayed: false,
    });

    expect(pricing.quoteInTransaction).toHaveBeenCalledWith(
      {
        paymentMethod: PaymentMethod.POINT,
        cafeAccountId: 61n,
        items: input().items,
      },
      tx,
      NOW,
    );
    const createData = tx.cafeOrder.create.mock.calls[0][0].data;
    expect(createData).toEqual(
      expect.objectContaining({
        order_number: expect.stringMatching(/^PO-[0-9a-f-]{36}$/),
        idempotency_key: 'point-order-1',
        idempotency_fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
        cafe_account_id: 61n,
        call_name: null,
        payment_method: PaymentMethod.POINT,
        status: CafeOrderStatus.WAITING,
        subtotal_amount: 9_000n,
        discount_amount: 1_000n,
        total_amount: 8_000n,
      }),
    );
    expect(createData.items.create[0]).toEqual(
      expect.objectContaining({
        menu_name_snapshot: '아메리카노',
        base_unit_price_snapshot: 4_000n,
        gross_amount: 9_000n,
        discount_amount: 1_000n,
        net_amount: 8_000n,
      }),
    );
    expect(createData.items.create[0].options.create[0]).toEqual(
      expect.objectContaining({
        option_group_name_snapshot: '샷',
        option_name_snapshot: '샷 추가',
        option_unit_price_snapshot: 500n,
        quantity: 2,
      }),
    );
    expect(createData.statusHistory.create).toEqual({
      from_status: null,
      to_status: CafeOrderStatus.WAITING,
      changed_by_user_id: null,
      reason: null,
      occurred_at: NOW,
    });
    expect(ledger.postInTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        walletId: 81n,
        transactionType: 'ORDER_PAYMENT',
        walletDelta: -8_000n,
        sourceType: 'CAFE_ORDER',
        sourceId: 91n,
        idempotencyKey: 'point-order-1',
        actorCafeAccountId: 61n,
      }),
      tx,
    );
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  it('같은 key·fingerprint는 주문과 원장 결과를 재생한다', async () => {
    const { service, prisma, tx } = harness();
    await service.create(input());
    const fingerprint = tx.cafeOrder.create.mock.calls[0][0].data.idempotency_fingerprint;
    prisma.cafeOrder.findUnique.mockResolvedValueOnce(existingOrder(fingerprint));
    prisma.cafeLedgerTransaction.findFirst.mockResolvedValueOnce({ id: 121n });

    await expect(service.create(input())).resolves.toEqual({
      orderId: 91n,
      orderNumber: 'PO-test-order',
      status: CafeOrderStatus.WAITING,
      subtotalAmount: 9_000n,
      discountAmount: 1_000n,
      totalAmount: 8_000n,
      ledgerTransactionId: 121n,
      replayed: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.cafeOrder.create).toHaveBeenCalledTimes(1);
  });
  it('같은 key의 다른 command는 충돌한다', async () => {
    const { service, prisma, tx } = harness();
    await service.create(input());
    const fingerprint = tx.cafeOrder.create.mock.calls[0][0].data.idempotency_fingerprint;
    prisma.cafeOrder.findUnique.mockResolvedValueOnce(existingOrder(fingerprint));

    await expect(
      service.create(input({ items: [{ ...input().items[0], quantity: 3 }] })),
    ).rejects.toBeInstanceOf(OrderConflictError);
  });

  it('option ID 순서가 달라도 같은 canonical command로 재생한다', async () => {
    const { service, prisma, tx } = harness();
    await service.create(
      input({ items: [{ clientLineId: 'line-1', menuId: 31n, quantity: 1, optionIds: [52n, 51n] }] }),
    );
    const fingerprint = tx.cafeOrder.create.mock.calls[0][0].data.idempotency_fingerprint;
    prisma.cafeOrder.findUnique.mockResolvedValueOnce(existingOrder(fingerprint));
    prisma.cafeLedgerTransaction.findFirst.mockResolvedValueOnce({ id: 121n });

    await expect(
      service.create(
        input({ items: [{ clientLineId: 'line-1', menuId: 31n, quantity: 1, optionIds: [51n, 52n] }] }),
      ),
    ).resolves.toEqual(expect.objectContaining({ replayed: true, ledgerTransactionId: 121n }));
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('총액 0 WEEKLY_FREE 주문은 APPLIED만 기록하고 0원 원장을 만들지 않는다', async () => {
    const { service, pricing, ledger, tx } = harness();
    pricing.quoteInTransaction.mockResolvedValueOnce(
      quote({
        lines: [
          {
            ...quote().lines[0],
            quantity: 1,
            grossAmount: 4_500n,
            discountAmount: 4_500n,
            netAmount: 0n,
          },
        ],
        subtotalAmount: 4_500n,
        discountAmount: 4_500n,
        totalAmount: 0n,
        appliedPromotions: [
          {
            promotionId: 72n,
            promotionName: '주간 무료 한 잔',
            promotionType: 'WEEKLY_FREE',
            amount: 4_500n,
            lineDiscounts: [{ lineId: 'line-1', amount: 4_500n }],
            conditionSummary: { combinability: 'EXCLUSIVE', priority: 100 },
          },
        ],
      }),
    );

    const result = await service.create(input());

    expect(result.ledgerTransactionId).toBeNull();
    expect(ledger.postInTransaction).not.toHaveBeenCalled();
    expect(tx.weeklyFreeUsage.create).toHaveBeenCalledWith({
      data: {
        cafe_account_id: 61n,
        order_id: 91n,
        week_start: WEEK_START,
        amount: 4_500n,
        usage_type: 'APPLIED',
        reverses_usage_id: null,
      },
    });
  });

  it('활성 계정·PIN 변경 완료·Wallet 경계를 fail-closed한다', async () => {
    const { service, tx, pricing } = harness();
    tx.cafeAccount.findFirst.mockResolvedValueOnce(null);

    await expect(service.create(input())).rejects.toBeInstanceOf(OrderUnavailableError);
    expect(tx.cafeAccount.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ pin_change_required: false, deleted_at: null }),
      }),
    );
    expect(pricing.quoteInTransaction).not.toHaveBeenCalled();
  });

  it('재주문은 같은 계정의 활성 REFUNDED 포인트 주문만 허용한다', async () => {
    const { service, tx } = harness();
    tx.cafeOrder.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.create(input({ reorderedFromOrderId: 90n })),
    ).rejects.toBeInstanceOf(OrderNotFoundError);
    expect(tx.cafeOrder.findFirst).toHaveBeenCalledWith({
      where: {
        id: 90n,
        cafe_account_id: 61n,
        payment_method: PaymentMethod.POINT,
        status: CafeOrderStatus.REFUNDED,
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it('잔액 부족과 DB 장애를 성공으로 바꾸지 않는다', async () => {
    const insufficient = harness();
    const balanceError = new InsufficientWalletBalanceError('지갑 잔액이 부족합니다.');
    insufficient.ledger.postInTransaction.mockRejectedValueOnce(balanceError);
    await expect(insufficient.service.create(input())).rejects.toBe(balanceError);

    const unavailable = harness();
    const databaseError = new Error('database unavailable');
    unavailable.prisma.cafeOrder.findUnique.mockRejectedValueOnce(databaseError);
    await expect(unavailable.service.create(input())).rejects.toBe(databaseError);
  });

  it('P2002와 P2034를 주문 충돌로 정규화한다', async () => {
    const unique = harness();
    unique.prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    await expect(unique.service.create(input())).rejects.toBeInstanceOf(OrderConflictError);

    const concurrent = harness();
    concurrent.prisma.$transaction.mockRejectedValueOnce({ code: 'P2034' });
    await expect(concurrent.service.create(input())).rejects.toBeInstanceOf(OrderConcurrencyError);
  });
});
