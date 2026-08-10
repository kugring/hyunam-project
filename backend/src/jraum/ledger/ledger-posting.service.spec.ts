import {
  CafeLedgerAccountType,
  CafeLedgerTransactionType,
  LedgerEntryDirection,
  Prisma,
} from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  InsufficientWalletBalanceError,
  LedgerAlreadyReversedError,
  LedgerConcurrencyError,
  LedgerConflictError,
  LedgerInputError,
  LedgerUnavailableError,
} from './ledger.errors';
import { LedgerPostingService, type PostWalletTransactionInput } from './ledger-posting.service';

const NOW = new Date('2026-08-04T08:09:10.111Z');

function walletRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 71n,
    balance: 1_000n,
    version: 2n,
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
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    cafeAccount: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    cafeWallet: {
      findFirst: jest.fn().mockResolvedValue(walletRecord()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeLedgerAccount: {
      findFirst: jest.fn().mockResolvedValue({ id: 91n }),
    },
    cafeLedgerTransaction: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 101n }),
    },
    cafeLedgerEntry: { createMany: jest.fn().mockResolvedValue({ count: 2 }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 111n }) },
  };
}

function prismaWithTransaction(transaction: object) {
  const existing = jest.fn().mockResolvedValue(null);
  return {
    cafeLedgerTransaction: { findUnique: existing },
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

function chargeInput(overrides: Partial<PostWalletTransactionInput> = {}) {
  return {
    walletId: 71n,
    transactionType: CafeLedgerTransactionType.POINT_CHARGE,
    walletDelta: 500n,
    sourceType: 'POINT_CHARGE_REQUEST',
    sourceId: 81n,
    idempotencyKey: 'charge-81',
    actorUserId: 11n,
    actorCafeAccountId: 31n,
    metadata: { note: '현장 충전' },
    occurredAt: NOW,
    ...overrides,
  } satisfies PostWalletTransactionInput;
}

function originalTransaction() {
  return {
    id: 101n,
    entries: [
      {
        ledger_account_id: 61n,
        direction: LedgerEntryDirection.CREDIT,
        amount: 500n,
        ledgerAccount: {
          account_type: CafeLedgerAccountType.CUSTOMER_WALLET,
          cafe_wallet_id: 71n,
          deleted_at: null,
        },
      },
      {
        ledger_account_id: 91n,
        direction: LedgerEntryDirection.DEBIT,
        amount: 500n,
        ledgerAccount: {
          account_type: CafeLedgerAccountType.POINT_ISSUANCE,
          cafe_wallet_id: null,
          deleted_at: null,
        },
      },
    ],
  };
}

describe('LedgerPostingService', () => {
  it('외부 transaction client에서는 nested transaction 없이 같은 분개 경계를 사용한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new LedgerPostingService(prisma);

    await expect(
      service.postInTransaction(
        chargeInput(),
        transaction as unknown as Prisma.TransactionClient,
      ),
    ).resolves.toEqual({
      ledgerTransactionId: 101n,
      walletId: 71n,
      balance: 1_500n,
      version: 3n,
      replayed: false,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(transaction.cafeLedgerEntry.createMany).toHaveBeenCalledTimes(1);
  });

  it('충전을 credit-normal 복식 분개와 Wallet version CAS·Outbox로 원자 기록한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new LedgerPostingService(prisma);

    await expect(service.post(chargeInput())).resolves.toEqual({
      ledgerTransactionId: 101n,
      walletId: 71n,
      balance: 1_500n,
      version: 3n,
      replayed: false,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.cafeLedgerTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        transaction_type: CafeLedgerTransactionType.POINT_CHARGE,
        source_type: 'POINT_CHARGE_REQUEST',
        source_id: 81n,
        idempotency_key: 'charge-81',
        actor_user_id: 11n,
        actor_cafe_account_id: 31n,
        occurred_at: NOW,
        metadata: expect.objectContaining({
          command_fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
          wallet_id: '71',
          wallet_balance_after: '1500',
          wallet_version_after: '3',
        }),
      }),
      select: { id: true },
    });
    expect(transaction.cafeLedgerEntry.createMany).toHaveBeenCalledWith({
      data: [
        {
          ledger_transaction_id: 101n,
          ledger_account_id: 61n,
          direction: LedgerEntryDirection.CREDIT,
          amount: 500n,
          balance_after: 1_500n,
        },
        {
          ledger_transaction_id: 101n,
          ledger_account_id: 91n,
          direction: LedgerEntryDirection.DEBIT,
          amount: 500n,
          balance_after: null,
        },
      ],
    });
    expect(transaction.cafeWallet.updateMany).toHaveBeenCalledWith({
      where: { id: 71n, version: 2n, deleted_at: null },
      data: { balance: 1_500n, version: { increment: 1n } },
    });
    expect(transaction.outboxEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ event_type: 'CAFE_WALLET_BALANCE_CHANGED' }),
    });
  });

  it('같은 idempotency key와 같은 command는 최초 결과를 반환하고 다시 쓰지 않는다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new LedgerPostingService(prisma);
    const input = chargeInput();
    await service.post(input);
    const metadata = transaction.cafeLedgerTransaction.create.mock.calls[0][0].data.metadata;
    (prisma.cafeLedgerTransaction.findUnique as jest.Mock).mockResolvedValue({
      id: 101n,
      metadata,
    });

    await expect(service.post(input)).resolves.toEqual({
      ledgerTransactionId: 101n,
      walletId: 71n,
      balance: 1_500n,
      version: 3n,
      replayed: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('같은 idempotency key의 다른 command는 conflict로 거부한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new LedgerPostingService(prisma);
    const input = chargeInput();
    await service.post(input);
    const metadata = transaction.cafeLedgerTransaction.create.mock.calls[0][0].data.metadata;
    (prisma.cafeLedgerTransaction.findUnique as jest.Mock).mockResolvedValue({
      id: 101n,
      metadata,
    });

    await expect(service.post(chargeInput({ walletDelta: 600n }))).rejects.toBeInstanceOf(
      LedgerConflictError,
    );
  });

  it('거래 유형의 증감 방향·입력 범위를 fail-closed 검증한다', async () => {
    const prisma = prismaWithTransaction(transactionHarness());
    const service = new LedgerPostingService(prisma);

    await expect(service.post(chargeInput({ walletDelta: -1n }))).rejects.toBeInstanceOf(
      LedgerInputError,
    );
    await expect(
      service.post(chargeInput({ sourceType: 'not allowed' })),
    ).rejects.toBeInstanceOf(LedgerInputError);
    await expect(service.post(chargeInput({ idempotencyKey: ' ' }))).rejects.toBeInstanceOf(
      LedgerInputError,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('결제 후 음수 잔액을 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.cafeWallet.findFirst.mockResolvedValue(walletRecord({ balance: 200n }));
    const service = new LedgerPostingService(prismaWithTransaction(transaction));

    await expect(
      service.post(
        chargeInput({
          transactionType: CafeLedgerTransactionType.ORDER_PAYMENT,
          walletDelta: -300n,
          sourceType: 'CAFE_ORDER',
        }),
      ),
    ).rejects.toBeInstanceOf(InsufficientWalletBalanceError);
    expect(transaction.cafeLedgerTransaction.create).not.toHaveBeenCalled();
  });

  it('거래 후 잔액과 version의 signed BIGINT 경계를 검사한다', async () => {
    const overflow = transactionHarness();
    overflow.cafeWallet.findFirst.mockResolvedValue(
      walletRecord({ balance: 9_223_372_036_854_775_807n }),
    );
    await expect(
      new LedgerPostingService(prismaWithTransaction(overflow)).post(chargeInput()),
    ).rejects.toBeInstanceOf(LedgerInputError);

    const versionExhausted = transactionHarness();
    versionExhausted.cafeWallet.findFirst.mockResolvedValue(
      walletRecord({ version: 9_223_372_036_854_775_807n }),
    );
    await expect(
      new LedgerPostingService(prismaWithTransaction(versionExhausted)).post(chargeInput()),
    ).rejects.toBeInstanceOf(LedgerUnavailableError);
  });

  it('시스템 계정 누락과 Wallet version 경쟁을 구분한다', async () => {
    const missing = transactionHarness();
    missing.cafeLedgerAccount.findFirst.mockResolvedValue(null);
    await expect(
      new LedgerPostingService(prismaWithTransaction(missing)).post(chargeInput()),
    ).rejects.toBeInstanceOf(LedgerUnavailableError);

    const competing = transactionHarness();
    competing.cafeWallet.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      new LedgerPostingService(prismaWithTransaction(competing)).post(chargeInput()),
    ).rejects.toBeInstanceOf(LedgerConcurrencyError);
  });

  it('REVERSAL은 원분개 방향을 반대로 추가하고 Wallet을 되돌린다', async () => {
    const transaction = transactionHarness();
    transaction.cafeWallet.findFirst.mockResolvedValue(walletRecord({ balance: 1_500n }));
    transaction.cafeLedgerTransaction.findFirst
      .mockResolvedValueOnce(originalTransaction())
      .mockResolvedValueOnce(null);
    const service = new LedgerPostingService(prismaWithTransaction(transaction));

    await expect(
      service.reverse({
        originalTransactionId: 101n,
        idempotencyKey: 'reverse-101',
        actorUserId: 11n,
        actorCafeAccountId: 31n,
        occurredAt: NOW,
      }),
    ).resolves.toEqual({
      ledgerTransactionId: 101n,
      walletId: 71n,
      balance: 1_000n,
      version: 3n,
      replayed: false,
    });
    expect(transaction.cafeLedgerTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        transaction_type: CafeLedgerTransactionType.REVERSAL,
        source_type: 'CAFE_LEDGER_TRANSACTION',
        source_id: 101n,
        reversal_of_transaction_id: 101n,
      }),
      select: { id: true },
    });
    expect(transaction.cafeLedgerEntry.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          ledger_account_id: 61n,
          direction: LedgerEntryDirection.DEBIT,
          balance_after: 1_000n,
        }),
        expect.objectContaining({
          ledger_account_id: 91n,
          direction: LedgerEntryDirection.CREDIT,
          balance_after: null,
        }),
      ],
    });
  });

  it('원거래당 두 번째 REVERSAL과 불균형 원거래를 거부한다', async () => {
    const duplicate = transactionHarness();
    duplicate.cafeLedgerTransaction.findFirst
      .mockResolvedValueOnce(originalTransaction())
      .mockResolvedValueOnce({ id: 102n });
    await expect(
      new LedgerPostingService(prismaWithTransaction(duplicate)).reverse({
        originalTransactionId: 101n,
        idempotencyKey: 'reverse-again',
      }),
    ).rejects.toBeInstanceOf(LedgerAlreadyReversedError);

    const unbalanced = transactionHarness();
    const invalidOriginal = originalTransaction();
    invalidOriginal.entries[1].amount = 400n;
    unbalanced.cafeLedgerTransaction.findFirst
      .mockResolvedValueOnce(invalidOriginal)
      .mockResolvedValueOnce(null);
    await expect(
      new LedgerPostingService(prismaWithTransaction(unbalanced)).reverse({
        originalTransactionId: 101n,
        idempotencyKey: 'reverse-invalid',
      }),
    ).rejects.toBeInstanceOf(LedgerUnavailableError);
  });

  it('DB 장애는 인증·업무 오류로 가장하지 않고 전파한다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const prisma = {
      cafeLedgerTransaction: { findUnique: jest.fn().mockRejectedValue(error) },
    } as unknown as PrismaService;
    await expect(new LedgerPostingService(prisma).post(chargeInput())).rejects.toBe(error);
  });
});
