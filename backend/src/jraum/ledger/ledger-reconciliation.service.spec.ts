import { CafeLedgerAccountType, LedgerEntryDirection, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { LedgerInputError, LedgerNotFoundError, LedgerUnavailableError } from './ledger.errors';
import { LedgerReconciliationService } from './ledger-reconciliation.service';

const NOW = new Date('2026-08-04T09:10:11.012Z');

function walletRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 71n,
    balance: 500n,
    customer_ledger_account_id: 61n,
    customerLedgerAccount: {
      id: 61n,
      account_type: CafeLedgerAccountType.CUSTOMER_WALLET,
      cafe_wallet_id: 71n,
      deleted_at: null,
    },
    ...overrides,
  };
}

function transactionHarness() {
  return {
    cafeWallet: { findFirst: jest.fn().mockResolvedValue(walletRecord()) },
    cafeLedgerEntry: {
      groupBy: jest.fn().mockResolvedValue([
        { direction: LedgerEntryDirection.CREDIT, _sum: { amount: 700n } },
        { direction: LedgerEntryDirection.DEBIT, _sum: { amount: 200n } },
      ]),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 121n }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 122n }) },
  };
}

function prismaWithTransaction(transaction: object): PrismaService {
  return {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

describe('LedgerReconciliationService', () => {
  it('credit-debit 원장 잔액과 Wallet 투영이 같으면 읽기만 한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new LedgerReconciliationService(prisma);

    await expect(service.reconcileWallet(71n, NOW)).resolves.toEqual({
      walletId: 71n,
      projectedBalance: 500n,
      ledgerBalance: 500n,
      difference: 0n,
      matches: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.cafeLedgerEntry.groupBy).toHaveBeenCalledWith({
      by: ['direction'],
      where: {
        ledger_account_id: 61n,
        deleted_at: null,
        ledgerTransaction: { deleted_at: null },
      },
      _sum: { amount: true },
    });
    expect(transaction.auditLog.create).not.toHaveBeenCalled();
    expect(transaction.outboxEvent.create).not.toHaveBeenCalled();
  });

  it('불일치는 AuditLog·Outbox를 남기고 Wallet을 수정하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.cafeWallet.findFirst.mockResolvedValue(walletRecord({ balance: 600n }));
    const service = new LedgerReconciliationService(prismaWithTransaction(transaction));

    await expect(service.reconcileWallet(71n, NOW)).resolves.toEqual({
      walletId: 71n,
      projectedBalance: 600n,
      ledgerBalance: 500n,
      difference: 100n,
      matches: false,
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: {
        actor_user_id: null,
        action: 'CAFE_WALLET_RECONCILIATION_MISMATCH',
        target_type: 'CAFE_WALLET',
        target_id: 71n,
        occurred_at: NOW,
        metadata: {
          projectedBalance: '600',
          ledgerBalance: '500',
          difference: '100',
        },
      },
    });
    expect(transaction.outboxEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        event_type: 'CAFE_WALLET_RECONCILIATION_MISMATCH',
      }),
    });
    expect(transaction.cafeWallet).not.toHaveProperty('update');
    expect(transaction.cafeWallet).not.toHaveProperty('updateMany');
  });

  it('분개가 없으면 원장 잔액 0으로 대사한다', async () => {
    const transaction = transactionHarness();
    transaction.cafeWallet.findFirst.mockResolvedValue(walletRecord({ balance: 0n }));
    transaction.cafeLedgerEntry.groupBy.mockResolvedValue([]);

    await expect(
      new LedgerReconciliationService(prismaWithTransaction(transaction)).reconcileWallet(71n),
    ).resolves.toMatchObject({ ledgerBalance: 0n, matches: true });
  });

  it('유효하지 않은 ID·없는 Wallet·깨진 연결을 구분한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new LedgerReconciliationService(prisma);
    await expect(service.reconcileWallet(0n)).rejects.toBeInstanceOf(LedgerInputError);
    expect(prisma.$transaction).not.toHaveBeenCalled();

    transaction.cafeWallet.findFirst.mockResolvedValueOnce(null);
    await expect(service.reconcileWallet(71n)).rejects.toBeInstanceOf(LedgerNotFoundError);

    transaction.cafeWallet.findFirst.mockResolvedValueOnce(
      walletRecord({
        customerLedgerAccount: {
          id: 61n,
          account_type: CafeLedgerAccountType.POINT_ISSUANCE,
          cafe_wallet_id: null,
          deleted_at: null,
        },
      }),
    );
    await expect(service.reconcileWallet(71n)).rejects.toBeInstanceOf(
      LedgerUnavailableError,
    );
  });

  it('DB 장애를 대사 일치로 숨기지 않는다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(error),
    } as unknown as PrismaService;
    await expect(new LedgerReconciliationService(prisma).reconcileWallet(71n)).rejects.toBe(
      error,
    );
  });
});
