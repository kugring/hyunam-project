import { CafeOrderStatus, PaymentMethod } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { LedgerPostingService } from '../ledger';
import {
  OrderConcurrencyError,
  OrderConflictError,
  OrderPermissionError,
  OrderStateConflictError,
  OrderUnavailableError,
} from './order.errors';
import {
  OrderLifecycleService,
  type TransitionOrderInput,
} from './order-lifecycle.service';

const NOW = new Date('2026-08-04T03:00:00.000Z');
const WEEK_START = new Date('2026-08-02T00:00:00.000Z');

function order(overrides: Record<string, unknown> = {}) {
  return {
    id: 91n,
    status: CafeOrderStatus.WAITING,
    payment_method: PaymentMethod.POINT,
    total_amount: 8_000n,
    cafe_account_id: 61n,
    cafeAccount: { deleted_at: null, wallet: { id: 81n, deleted_at: null } },
    weeklyFreeUsages: [],
    ...overrides,
  };
}

function transaction() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    cafeOrder: {
      findFirst: jest.fn().mockResolvedValue(order()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeOrderStatusHistory: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 101n }),
    },
    cafeLedgerTransaction: { findUnique: jest.fn().mockResolvedValue(null) },
    weeklyFreeUsage: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 111n }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 121n }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 131n }) },
  };
}

function harness() {
  const tx = transaction();
  const prisma = {
    cafeOrderStatusHistory: { findUnique: jest.fn().mockResolvedValue(null) },
    cafeLedgerTransaction: { findUnique: jest.fn().mockResolvedValue(null) },
    weeklyFreeUsage: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)),
  };
  const ledger = {
    postInTransaction: jest.fn().mockResolvedValue({
      ledgerTransactionId: 141n,
      walletId: 81n,
      balance: 20_000n,
      version: 3n,
      replayed: false,
    }),
  };
  return {
    tx,
    prisma,
    ledger,
    service: new OrderLifecycleService(
      prisma as unknown as PrismaService,
      ledger as unknown as LedgerPostingService,
    ),
  };
}

function input(overrides: Partial<TransitionOrderInput> = {}): TransitionOrderInput {
  return {
    orderId: 91n,
    actorUserId: 11n,
    action: 'CANCEL',
    idempotencyKey: 'order-cancel-91',
    reason: '  고객 요청  ',
    occurredAt: NOW,
    ...overrides,
  };
}

function existingHistory(
  fingerprint: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    id: 101n,
    order_id: 91n,
    from_status: CafeOrderStatus.WAITING,
    to_status: CafeOrderStatus.CANCELLED,
    idempotency_fingerprint: fingerprint,
    order: { id: 91n },
    ...overrides,
  };
}

describe('OrderLifecycleService', () => {
  it('COMPLETE는 WAITING CAS·불변 이력·감사·Outbox만 기록한다', async () => {
    const { service, tx, ledger } = harness();
    tx.cafeOrder.findFirst.mockResolvedValueOnce(
      order({ weeklyFreeUsages: [{ id: 151n, amount: 4_500n, week_start: WEEK_START }] }),
    );

    await expect(
      service.transition(
        input({ action: 'COMPLETE', idempotencyKey: 'order-complete-91', reason: null }),
      ),
    ).resolves.toEqual({
      orderId: 91n,
      statusHistoryId: 101n,
      fromStatus: CafeOrderStatus.WAITING,
      toStatus: CafeOrderStatus.COMPLETED,
      ledgerTransactionId: null,
      weeklyFreeReversalId: null,
      replayed: false,
    });
    expect(tx.cafeOrder.updateMany).toHaveBeenCalledWith({
      where: { id: 91n, status: CafeOrderStatus.WAITING, deleted_at: null },
      data: { status: CafeOrderStatus.COMPLETED, completed_at: NOW },
    });
    expect(tx.cafeOrderStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        order_id: 91n,
        from_status: CafeOrderStatus.WAITING,
        to_status: CafeOrderStatus.COMPLETED,
        changed_by_user_id: 11n,
        reason: null,
        occurred_at: NOW,
      }),
      select: { id: true },
    });
    expect(ledger.postInTransaction).not.toHaveBeenCalled();
    expect(tx.weeklyFreeUsage.create).not.toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  it('POINT CANCEL은 전액 반환 원장과 WEEKLY_FREE REVERSED를 원자 기록한다', async () => {
    const { service, tx, ledger } = harness();
    tx.cafeOrder.findFirst.mockResolvedValueOnce(
      order({
        weeklyFreeUsages: [{ id: 151n, amount: 4_500n, week_start: WEEK_START }],
      }),
    );

    await expect(service.transition(input())).resolves.toEqual(
      expect.objectContaining({
        toStatus: CafeOrderStatus.CANCELLED,
        ledgerTransactionId: 141n,
        weeklyFreeReversalId: 111n,
      }),
    );
    expect(ledger.postInTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        walletId: 81n,
        transactionType: 'ORDER_CANCELLATION',
        walletDelta: 8_000n,
        sourceType: 'CAFE_ORDER',
        sourceId: 91n,
        actorUserId: 11n,
      }),
      tx,
    );
    expect(tx.weeklyFreeUsage.create).toHaveBeenCalledWith({
      data: {
        cafe_account_id: 61n,
        order_id: 91n,
        week_start: WEEK_START,
        amount: 4_500n,
        usage_type: 'REVERSED',
        reverses_usage_id: 151n,
      },
      select: { id: true },
    });
  });

  it('POINT REFUND는 COMPLETED에서만 ORDER_REFUND로 반환한다', async () => {
    const { service, tx, ledger } = harness();
    tx.cafeOrder.findFirst.mockResolvedValueOnce(order({ status: CafeOrderStatus.COMPLETED }));

    await expect(
      service.transition(input({ action: 'REFUND', idempotencyKey: 'order-refund-91' })),
    ).resolves.toEqual(expect.objectContaining({ toStatus: CafeOrderStatus.REFUNDED }));
    expect(tx.cafeOrder.updateMany).toHaveBeenCalledWith({
      where: { id: 91n, status: CafeOrderStatus.COMPLETED, deleted_at: null },
      data: { status: CafeOrderStatus.REFUNDED, refunded_at: NOW },
    });
    expect(ledger.postInTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ transactionType: 'ORDER_REFUND', walletDelta: 8_000n }),
      tx,
    );
  });

  it.each([
    [PaymentMethod.CASH, 8_000n],
    [PaymentMethod.POINT, 0n],
  ])('%s 또는 총액 %s 주문 취소는 반환 원장을 만들지 않는다', async (method, total) => {
    const { service, tx, ledger } = harness();
    tx.cafeOrder.findFirst.mockResolvedValueOnce(
      order({
        payment_method: method,
        total_amount: total,
        cafe_account_id: method === PaymentMethod.CASH ? null : 61n,
        cafeAccount: method === PaymentMethod.CASH ? null : order().cafeAccount,
      }),
    );

    await service.transition(input());
    expect(ledger.postInTransaction).not.toHaveBeenCalled();
  });

  it('활성 keeper User가 아니면 상태를 바꾸지 않는다', async () => {
    const { service, tx } = harness();
    tx.user.findFirst.mockResolvedValueOnce(null);

    await expect(service.transition(input())).rejects.toBeInstanceOf(OrderPermissionError);
    expect(tx.cafeOrder.findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ['COMPLETE', CafeOrderStatus.COMPLETED],
    ['CANCEL', CafeOrderStatus.COMPLETED],
    ['REFUND', CafeOrderStatus.WAITING],
    ['REFUND', CafeOrderStatus.CANCELLED],
  ] as const)('%s가 허용되지 않는 %s 상태를 거부한다', async (action, status) => {
    const { service, tx } = harness();
    tx.cafeOrder.findFirst.mockResolvedValueOnce(order({ status }));

    await expect(
      service.transition(input({ action, idempotencyKey: `${action}-${status}` })),
    ).rejects.toBeInstanceOf(OrderStateConflictError);
    expect(tx.cafeOrder.updateMany).not.toHaveBeenCalled();
  });

  it('상태 updateMany CAS 0행을 동시성 충돌로 처리한다', async () => {
    const { service, tx, ledger } = harness();
    tx.cafeOrder.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(service.transition(input())).rejects.toBeInstanceOf(OrderConcurrencyError);
    expect(ledger.postInTransaction).not.toHaveBeenCalled();
  });

  it('같은 key·fingerprint는 최초 이력·원장·보정 결과를 재생한다', async () => {
    const { service, tx, prisma } = harness();
    await service.transition(input());
    const fingerprint = tx.cafeOrderStatusHistory.create.mock.calls[0][0].data.idempotency_fingerprint;
    prisma.cafeOrderStatusHistory.findUnique.mockResolvedValueOnce(existingHistory(fingerprint));
    prisma.cafeLedgerTransaction.findUnique.mockResolvedValueOnce({ id: 141n });
    prisma.weeklyFreeUsage.findFirst.mockResolvedValueOnce({ id: 111n });

    await expect(service.transition(input())).resolves.toEqual({
      orderId: 91n,
      statusHistoryId: 101n,
      fromStatus: CafeOrderStatus.WAITING,
      toStatus: CafeOrderStatus.CANCELLED,
      ledgerTransactionId: 141n,
      weeklyFreeReversalId: 111n,
      replayed: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('같은 key의 다른 전이 command는 충돌한다', async () => {
    const { service, tx, prisma } = harness();
    await service.transition(input());
    const fingerprint = tx.cafeOrderStatusHistory.create.mock.calls[0][0].data.idempotency_fingerprint;
    prisma.cafeOrderStatusHistory.findUnique.mockResolvedValueOnce(existingHistory(fingerprint));

    await expect(
      service.transition(input({ reason: '다른 사유' })),
    ).rejects.toBeInstanceOf(OrderConflictError);
  });

  it('음수 총액·중복 미보정 APPLIED·유효하지 않은 반환 Wallet을 fail-closed한다', async () => {
    const negative = harness();
    negative.tx.cafeOrder.findFirst.mockResolvedValueOnce(order({ total_amount: -1n }));
    await expect(negative.service.transition(input())).rejects.toBeInstanceOf(OrderUnavailableError);

    const duplicate = harness();
    duplicate.tx.cafeOrder.findFirst.mockResolvedValueOnce(
      order({
        weeklyFreeUsages: [
          { id: 1n, amount: 100n, week_start: WEEK_START },
          { id: 2n, amount: 100n, week_start: WEEK_START },
        ],
      }),
    );
    await expect(duplicate.service.transition(input())).rejects.toBeInstanceOf(OrderUnavailableError);

    const wallet = harness();
    wallet.tx.cafeOrder.findFirst.mockResolvedValueOnce(
      order({ cafeAccount: { deleted_at: null, wallet: null } }),
    );
    await expect(wallet.service.transition(input())).rejects.toBeInstanceOf(OrderUnavailableError);
  });

  it('P2002·P2034와 DB 오류를 성공으로 바꾸지 않는다', async () => {
    const unique = harness();
    unique.prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    await expect(unique.service.transition(input())).rejects.toBeInstanceOf(OrderConflictError);

    const concurrency = harness();
    concurrency.prisma.$transaction.mockRejectedValueOnce({ code: 'P2034' });
    await expect(concurrency.service.transition(input())).rejects.toBeInstanceOf(OrderConcurrencyError);

    const unavailable = harness();
    const databaseError = new Error('database unavailable');
    unavailable.prisma.cafeOrderStatusHistory.findUnique.mockRejectedValueOnce(databaseError);
    await expect(unavailable.service.transition(input())).rejects.toBe(databaseError);
  });
});
