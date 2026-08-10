import { CafeOrderStatus, CashOrderRequestStatus, PaymentMethod } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { PricingQuoteService, PricingUnavailableError, type PricingQuote } from '../catalog';
import { CashOrderRequestService, type CreateCashRequestInput } from './cash-order-request.service';
import { OrderConflictError, OrderPermissionError, OrderUnavailableError } from './order.errors';

const NOW = new Date('2026-08-04T03:00:00.000Z');
const EXPIRES_AT = new Date('2026-08-04T03:05:00.000Z');

function quote(overrides: Partial<PricingQuote> = {}): PricingQuote {
  return {
    quotedAt: NOW,
    weekStart: new Date('2026-08-02T00:00:00.000Z'),
    paymentMethod: PaymentMethod.CASH,
    cafeAccountId: null,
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
    cashOrderRequest: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 81n,
          request_number: data.request_number,
          expires_at: data.expires_at,
        }),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeOrder: { create: jest.fn().mockResolvedValue({ id: 91n }) },
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 101n }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 111n }) },
    $queryRaw: jest.fn().mockResolvedValue([{ current_time: NOW }]),
  };
}

function harness() {
  const tx = transaction();
  const prisma = {
    cashOrderRequest: { findUnique: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)),
  };
  const pricing = { quoteInTransaction: jest.fn().mockResolvedValue(quote()) };
  return {
    tx,
    prisma,
    pricing,
    service: new CashOrderRequestService(
      prisma as unknown as PrismaService,
      pricing as unknown as PricingQuoteService,
    ),
  };
}

function createInput(overrides: Partial<CreateCashRequestInput> = {}): CreateCashRequestInput {
  return {
    callName: '현금 손님',
    idempotencyKey: 'cash-request-1',
    occurredAt: NOW,
    items: [{ clientLineId: 'line-1', menuId: 31n, quantity: 2, optionIds: [51n] }],
    ...overrides,
  };
}

async function createWaiting(value = harness()) {
  await value.service.create(createInput());
  const data = value.tx.cashOrderRequest.create.mock.calls[0][0].data;
  return {
    value,
    request: {
      id: 81n,
      request_number: data.request_number as string,
      call_name: data.call_name as string,
      cart_snapshot: data.cart_snapshot,
      subtotal_amount: data.subtotal_amount as bigint,
      discount_amount: data.discount_amount as bigint,
      total_amount: data.total_amount as bigint,
      expires_at: data.expires_at as Date,
    },
  };
}

describe('CashOrderRequestService', () => {
  it('현금 버튼은 5분 WAITING snapshot과 Outbox만 만들고 주문은 만들지 않는다', async () => {
    const { service, tx, pricing } = harness();

    await expect(service.create(createInput())).resolves.toEqual({
      requestId: 81n,
      requestNumber: expect.stringMatching(/^CR-[0-9a-f-]{36}$/),
      status: CashOrderRequestStatus.WAITING,
      expiresAt: EXPIRES_AT,
      cafeOrderId: null,
      replayed: false,
    });

    expect(pricing.quoteInTransaction).toHaveBeenCalledWith(
      { paymentMethod: PaymentMethod.CASH, items: createInput().items },
      tx,
      NOW,
    );
    const data = tx.cashOrderRequest.create.mock.calls[0][0].data;
    expect(data).toEqual(
      expect.objectContaining({
        status: CashOrderRequestStatus.WAITING,
        subtotal_amount: 9_000n,
        discount_amount: 1_000n,
        total_amount: 8_000n,
        expires_at: EXPIRES_AT,
        idempotency_fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    );
    expect(data.cart_snapshot).toEqual(
      expect.objectContaining({ schema_version: 1, selections: [expect.any(Object)] }),
    );
    expect(tx.cafeOrder.create).not.toHaveBeenCalled();
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  it('같은 생성 key·fingerprint는 요청을 재생하고 다른 command는 충돌한다', async () => {
    const current = harness();
    await current.service.create(createInput());
    const data = current.tx.cashOrderRequest.create.mock.calls[0][0].data;
    current.prisma.cashOrderRequest.findUnique.mockResolvedValueOnce({
      id: 81n,
      request_number: data.request_number,
      status: CashOrderRequestStatus.WAITING,
      expires_at: data.expires_at,
      cafe_order_id: null,
      idempotency_fingerprint: data.idempotency_fingerprint,
    });
    await expect(current.service.create(createInput())).resolves.toEqual(
      expect.objectContaining({ requestId: 81n, replayed: true }),
    );

    current.prisma.cashOrderRequest.findUnique.mockResolvedValueOnce({
      id: 81n,
      request_number: data.request_number,
      status: CashOrderRequestStatus.WAITING,
      expires_at: data.expires_at,
      cafe_order_id: null,
      idempotency_fingerprint: data.idempotency_fingerprint,
    });
    await expect(
      current.service.create(createInput({ callName: '다른 손님' })),
    ).rejects.toBeInstanceOf(OrderConflictError);
    expect(current.prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('keeper 확인은 현재 판매 가능성만 재검사하고 저장 snapshot 가격으로 주문한다', async () => {
    const { value, request } = await createWaiting();
    value.tx.cashOrderRequest.findFirst.mockResolvedValueOnce(request);
    value.pricing.quoteInTransaction.mockResolvedValueOnce(
      quote({ subtotalAmount: 12_000n, discountAmount: 0n, totalAmount: 12_000n }),
    );

    await expect(
      value.service.resolve({
        requestId: 81n,
        action: 'CONFIRM',
        idempotencyKey: 'cash-confirm-1',
        actorUserId: 11n,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        status: CashOrderRequestStatus.CONFIRMED,
        cafeOrderId: 91n,
        replayed: false,
      }),
    );

    expect(value.pricing.quoteInTransaction).toHaveBeenLastCalledWith(
      { paymentMethod: PaymentMethod.CASH, items: createInput().items },
      value.tx,
      NOW,
    );
    const order = value.tx.cafeOrder.create.mock.calls[0][0].data;
    expect(order).toEqual(
      expect.objectContaining({
        payment_method: PaymentMethod.CASH,
        status: CafeOrderStatus.WAITING,
        call_name: '현금 손님',
        subtotal_amount: 9_000n,
        discount_amount: 1_000n,
        total_amount: 8_000n,
        createdBy: { connect: { id: 11n } },
      }),
    );
    expect(order.items.create[0]).toEqual(
      expect.objectContaining({
        gross_amount: 9_000n,
        discount_amount: 1_000n,
        net_amount: 8_000n,
      }),
    );
    expect(order.statusHistory.create).toEqual({
      from_status: null,
      to_status: CafeOrderStatus.WAITING,
      idempotency_key: null,
      idempotency_fingerprint: null,
      changed_by_user_id: 11n,
      reason: '현금 수납 확인',
      occurred_at: NOW,
    });
    expect(value.tx.cashOrderRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: CashOrderRequestStatus.WAITING }),
        data: expect.objectContaining({
          status: CashOrderRequestStatus.CONFIRMED,
          cafe_order_id: 91n,
          confirmed_by_user_id: 11n,
          confirmed_at: NOW,
        }),
      }),
    );
  });

  it('만료 경계는 DB 현재 시각으로 EXPIRED를 기록하고 주문을 만들지 않는다', async () => {
    const current = harness();
    current.tx.cashOrderRequest.findFirst.mockResolvedValueOnce({
      id: 81n,
      request_number: 'CR-expired',
      call_name: '현금 손님',
      cart_snapshot: null,
      subtotal_amount: 9_000n,
      discount_amount: 1_000n,
      total_amount: 8_000n,
      expires_at: NOW,
    });

    await expect(
      current.service.resolve({
        requestId: 81n,
        action: 'CONFIRM',
        idempotencyKey: 'cash-expired-1',
        actorUserId: 11n,
      }),
    ).resolves.toEqual(expect.objectContaining({ status: CashOrderRequestStatus.EXPIRED }));
    expect(current.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(current.pricing.quoteInTransaction).not.toHaveBeenCalled();
    expect(current.tx.cafeOrder.create).not.toHaveBeenCalled();
    expect(current.tx.cashOrderRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: CashOrderRequestStatus.EXPIRED }),
      }),
    );
  });

  it('현재 판매 불가는 CANCELLED를 기록하고 주문을 만들지 않는다', async () => {
    const { value, request } = await createWaiting();
    value.tx.cashOrderRequest.findFirst.mockResolvedValueOnce(request);
    value.pricing.quoteInTransaction.mockRejectedValueOnce(
      new PricingUnavailableError('판매할 수 없습니다.'),
    );

    await expect(
      value.service.resolve({
        requestId: 81n,
        action: 'CONFIRM',
        idempotencyKey: 'cash-unavailable-1',
        actorUserId: 11n,
      }),
    ).resolves.toEqual(expect.objectContaining({ status: CashOrderRequestStatus.CANCELLED }));
    expect(value.tx.cafeOrder.create).not.toHaveBeenCalled();
  });

  it('사용자 취소는 keeper 없이 WAITING만 CANCELLED로 CAS한다', async () => {
    const current = harness();
    current.tx.cashOrderRequest.findFirst.mockResolvedValueOnce({
      id: 81n,
      request_number: 'CR-cancel',
      call_name: '현금 손님',
      cart_snapshot: null,
      subtotal_amount: 9_000n,
      discount_amount: 1_000n,
      total_amount: 8_000n,
      expires_at: EXPIRES_AT,
    });

    await expect(
      current.service.resolve({
        requestId: 81n,
        action: 'CANCEL',
        idempotencyKey: 'cash-cancel-1',
      }),
    ).resolves.toEqual(expect.objectContaining({ status: CashOrderRequestStatus.CANCELLED }));
    expect(current.tx.user.findFirst).not.toHaveBeenCalled();
    expect(current.tx.auditLog.create).not.toHaveBeenCalled();
    expect(current.tx.cafeOrder.create).not.toHaveBeenCalled();
  });

  it('엄격 snapshot 검증은 변조 합계와 알 수 없는 필드를 거부한다', async () => {
    const { value, request } = await createWaiting();
    const malformed = structuredClone(request.cart_snapshot) as Record<string, unknown>;
    const quoteValue = malformed.quote as Record<string, unknown>;
    quoteValue.total_amount = '7000';
    quoteValue.unknown = true;
    value.tx.cashOrderRequest.findFirst.mockResolvedValueOnce({
      ...request,
      cart_snapshot: malformed,
    });

    await expect(
      value.service.resolve({
        requestId: 81n,
        action: 'CONFIRM',
        idempotencyKey: 'cash-malformed-1',
        actorUserId: 11n,
      }),
    ).rejects.toBeInstanceOf(OrderUnavailableError);
    expect(value.tx.cafeOrder.create).not.toHaveBeenCalled();
  });

  it('confirm은 활성 keeper를 fail-closed로 재확인한다', async () => {
    const current = harness();
    current.tx.user.findFirst.mockResolvedValueOnce(null);

    await expect(
      current.service.resolve({
        requestId: 81n,
        action: 'CONFIRM',
        idempotencyKey: 'cash-permission-1',
        actorUserId: 11n,
      }),
    ).rejects.toBeInstanceOf(OrderPermissionError);
    expect(current.tx.cashOrderRequest.findFirst).not.toHaveBeenCalled();
  });

  it('만료 worker는 DB 시각 기준 요청을 EXPIRED·Outbox로 일괄 영속화한다', async () => {
    const current = harness();
    current.tx.cashOrderRequest.findMany.mockResolvedValueOnce([
      { id: 81n, request_number: 'CR-1', expires_at: new Date(NOW.getTime() - 2_000) },
      { id: 82n, request_number: 'CR-2', expires_at: new Date(NOW.getTime() - 1_000) },
    ]);

    await expect(current.service.expireWaiting(25)).resolves.toBe(2);
    expect(current.tx.cashOrderRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: CashOrderRequestStatus.WAITING,
          expires_at: { lte: NOW },
        }),
        take: 25,
      }),
    );
    expect(current.tx.cashOrderRequest.updateMany).toHaveBeenCalledTimes(2);
    expect(current.tx.outboxEvent.create).toHaveBeenCalledTimes(2);
    expect(current.tx.cafeOrder.create).not.toHaveBeenCalled();
  });

  it('CAS·고유성·직렬화 경쟁과 DB 장애를 성공으로 바꾸지 않는다', async () => {
    const cas = harness();
    cas.tx.cashOrderRequest.findFirst.mockResolvedValueOnce({
      id: 81n,
      request_number: 'CR-cas',
      call_name: '현금 손님',
      cart_snapshot: null,
      subtotal_amount: 0n,
      discount_amount: 0n,
      total_amount: 0n,
      expires_at: EXPIRES_AT,
    });
    cas.tx.cashOrderRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      cas.service.resolve({ requestId: 81n, action: 'CANCEL', idempotencyKey: 'cash-cas-1' }),
    ).rejects.toBeInstanceOf(OrderConflictError);

    const unique = harness();
    unique.prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    await expect(unique.service.create(createInput())).rejects.toBeInstanceOf(OrderConflictError);

    const serial = harness();
    serial.prisma.$transaction.mockRejectedValueOnce({ code: 'P2034' });
    await expect(serial.service.create(createInput())).rejects.toBeInstanceOf(OrderConflictError);

    const unavailable = harness();
    const databaseError = new Error('database unavailable');
    unavailable.prisma.cashOrderRequest.findUnique.mockRejectedValueOnce(databaseError);
    await expect(unavailable.service.create(createInput())).rejects.toBe(databaseError);
  });
});
