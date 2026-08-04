import { CafeLedgerTransactionType, PointChargeRequestStatus } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { LedgerPostingService } from '../ledger';
import {
  PointChargeConflictError,
  PointChargeInputError,
  PointChargePermissionError,
  PointChargeUnavailableError,
} from './point-charge.errors';
import {
  PointChargeService,
  type CreatePointChargeRequestInput,
  type DirectPointChargeInput,
} from './point-charge.service';

const NOW = new Date('2026-08-04T03:00:00.000Z');
const EXPIRES_AT = new Date('2026-08-04T03:05:00.000Z');

function transaction() {
  return {
    pointChargeRequest: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 71n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeAccount: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.is_keeper === true) return Promise.resolve({ id: 62n });
        return Promise.resolve({ id: 61n, wallet: { id: 81n } });
      }),
    },
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 91n }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 101n }) },
    $queryRaw: jest.fn().mockResolvedValue([{ current_time: NOW }]),
  };
}

function harness() {
  const tx = transaction();
  const prisma = {
    pointChargeRequest: { findUnique: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)),
  };
  const ledger = {
    postInTransaction: jest.fn().mockResolvedValue({
      ledgerTransactionId: 111n,
      walletId: 81n,
      balance: 25_000n,
      version: 3n,
      replayed: false,
    }),
  };
  return {
    tx,
    prisma,
    ledger,
    service: new PointChargeService(
      prisma as unknown as PrismaService,
      ledger as unknown as LedgerPostingService,
    ),
  };
}

function createInput(
  overrides: Partial<CreatePointChargeRequestInput> = {},
): CreatePointChargeRequestInput {
  return {
    cafeAccountId: 61n,
    amount: 10_000n,
    requestedByUserId: 11n,
    idempotencyKey: 'charge-request-1',
    note: '주일 충전',
    occurredAt: NOW,
    ...overrides,
  };
}

function waiting(overrides: Record<string, unknown> = {}) {
  return {
    id: 71n,
    cafe_account_id: 61n,
    amount: 10_000n,
    requested_by_user_id: 11n,
    expires_at: EXPIRES_AT,
    note: '주일 충전',
    ...overrides,
  };
}

function directInput(overrides: Partial<DirectPointChargeInput> = {}): DirectPointChargeInput {
  return {
    cafeAccountId: 61n,
    amount: 10_000n,
    actorUserId: 12n,
    idempotencyKey: 'direct-charge-1',
    note: '현장 직접 충전',
    occurredAt: NOW,
    ...overrides,
  };
}

describe('PointChargeService', () => {
  it('개인 계정 소유권·PIN·Wallet을 확인하고 5분 WAITING 요청을 만든다', async () => {
    const { service, tx, ledger } = harness();

    await expect(service.createRequest(createInput())).resolves.toEqual({
      requestId: 71n,
      cafeAccountId: 61n,
      amount: 10_000n,
      status: PointChargeRequestStatus.WAITING,
      expiresAt: EXPIRES_AT,
      ledgerTransactionId: null,
      replayed: false,
    });

    expect(tx.cafeAccount.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 61n,
        user_id: 11n,
        pin_change_required: false,
        deleted_at: null,
      }),
      select: { id: true, wallet: { select: { id: true } } },
    });
    expect(tx.pointChargeRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        cafe_account_id: 61n,
        amount: 10_000n,
        status: PointChargeRequestStatus.WAITING,
        requested_by_user_id: 11n,
        expires_at: EXPIRES_AT,
        idempotency_fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
        ledger_transaction_id: null,
      }),
      select: { id: true },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
    expect(ledger.postInTransaction).not.toHaveBeenCalled();
  });

  it('충전 금액 범위·100원 단위와 요청 가능 계정을 fail-closed한다', async () => {
    const invalid = harness();
    for (const amount of [999n, 1_050n, 1_000_100n]) {
      await expect(invalid.service.createRequest(createInput({ amount }))).rejects.toBeInstanceOf(
        PointChargeInputError,
      );
    }
    expect(invalid.prisma.$transaction).not.toHaveBeenCalled();

    const unavailable = harness();
    unavailable.tx.cafeAccount.findFirst.mockResolvedValueOnce(null);
    await expect(unavailable.service.createRequest(createInput())).rejects.toBeInstanceOf(
      PointChargeUnavailableError,
    );
    expect(unavailable.tx.pointChargeRequest.create).not.toHaveBeenCalled();
  });

  it('같은 생성 key·fingerprint는 재생하고 다른 command는 충돌한다', async () => {
    const current = harness();
    await current.service.createRequest(createInput());
    const data = current.tx.pointChargeRequest.create.mock.calls[0][0].data;
    const existing = {
      id: 71n,
      cafe_account_id: 61n,
      amount: 10_000n,
      status: PointChargeRequestStatus.WAITING,
      expires_at: EXPIRES_AT,
      ledger_transaction_id: null,
      idempotency_fingerprint: data.idempotency_fingerprint,
    };
    current.prisma.pointChargeRequest.findUnique.mockResolvedValueOnce(existing);
    await expect(current.service.createRequest(createInput())).resolves.toEqual(
      expect.objectContaining({ requestId: 71n, replayed: true }),
    );

    current.prisma.pointChargeRequest.findUnique.mockResolvedValueOnce(existing);
    await expect(
      current.service.createRequest(createInput({ amount: 20_000n })),
    ).rejects.toBeInstanceOf(PointChargeConflictError);
    expect(current.prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('keeper 완료는 DB 시각·대상 Wallet을 재검사하고 POINT_CHARGE 원장을 연결한다', async () => {
    const current = harness();
    current.tx.pointChargeRequest.findFirst.mockResolvedValueOnce(waiting());

    await expect(
      current.service.resolveRequest({
        requestId: 71n,
        action: 'COMPLETE',
        actorUserId: 12n,
        idempotencyKey: 'charge-complete-1',
      }),
    ).resolves.toEqual({
      requestId: 71n,
      cafeAccountId: 61n,
      amount: 10_000n,
      status: PointChargeRequestStatus.COMPLETED,
      expiresAt: EXPIRES_AT,
      ledgerTransactionId: 111n,
      replayed: false,
    });

    expect(current.ledger.postInTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        walletId: 81n,
        transactionType: CafeLedgerTransactionType.POINT_CHARGE,
        walletDelta: 10_000n,
        sourceType: 'POINT_CHARGE_REQUEST',
        sourceId: 71n,
        idempotencyKey: 'charge-complete-1',
        actorUserId: 12n,
        actorCafeAccountId: 62n,
        occurredAt: NOW,
      }),
      current.tx,
    );
    expect(current.tx.pointChargeRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: PointChargeRequestStatus.COMPLETED,
          resolved_by_user_id: 12n,
          resolved_at: NOW,
          ledger_transaction_id: 111n,
        }),
      }),
    );
  });

  it('DB 시각이 만료 경계면 EXPIRED만 기록하고 원장을 만들지 않는다', async () => {
    const current = harness();
    current.tx.pointChargeRequest.findFirst.mockResolvedValueOnce(waiting({ expires_at: NOW }));

    await expect(
      current.service.resolveRequest({
        requestId: 71n,
        action: 'COMPLETE',
        actorUserId: 12n,
        idempotencyKey: 'charge-expired-1',
      }),
    ).resolves.toEqual(expect.objectContaining({ status: PointChargeRequestStatus.EXPIRED }));
    expect(current.ledger.postInTransaction).not.toHaveBeenCalled();
    expect(current.tx.pointChargeRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: PointChargeRequestStatus.EXPIRED,
          ledger_transaction_id: null,
        }),
      }),
    );
  });

  it('요청자 본인 취소는 keeper 없이 CANCELLED·원장 0건으로 처리한다', async () => {
    const current = harness();
    current.tx.pointChargeRequest.findFirst.mockResolvedValueOnce(waiting());

    await expect(
      current.service.resolveRequest({
        requestId: 71n,
        action: 'CANCEL',
        actorUserId: 11n,
        idempotencyKey: 'charge-cancel-owner-1',
      }),
    ).resolves.toEqual(expect.objectContaining({ status: PointChargeRequestStatus.CANCELLED }));
    expect(current.tx.user.findFirst).toHaveBeenCalledTimes(1);
    expect(current.tx.cafeAccount.findFirst).not.toHaveBeenCalled();
    expect(current.ledger.postInTransaction).not.toHaveBeenCalled();
  });

  it('다른 사용자의 취소와 완료는 활성 keeper를 요구한다', async () => {
    const denied = harness();
    denied.tx.pointChargeRequest.findFirst.mockResolvedValueOnce(waiting());
    denied.tx.cafeAccount.findFirst.mockResolvedValueOnce(null);
    await expect(
      denied.service.resolveRequest({
        requestId: 71n,
        action: 'CANCEL',
        actorUserId: 12n,
        idempotencyKey: 'charge-cancel-keeper-1',
      }),
    ).rejects.toBeInstanceOf(PointChargePermissionError);

    const keeper = harness();
    keeper.tx.pointChargeRequest.findFirst.mockResolvedValueOnce(waiting());
    await expect(
      keeper.service.resolveRequest({
        requestId: 71n,
        action: 'CANCEL',
        actorUserId: 12n,
        idempotencyKey: 'charge-cancel-keeper-2',
      }),
    ).resolves.toEqual(expect.objectContaining({ status: PointChargeRequestStatus.CANCELLED }));
  });

  it('같은 해결 key는 결과를 재생하고 완료-원장 연결 불일치는 거부한다', async () => {
    const current = harness();
    current.tx.pointChargeRequest.findFirst.mockResolvedValueOnce(waiting());
    await current.service.resolveRequest({
      requestId: 71n,
      action: 'CANCEL',
      actorUserId: 11n,
      idempotencyKey: 'charge-resolution-replay-1',
    });
    const data = current.tx.pointChargeRequest.updateMany.mock.calls[0][0].data;
    current.prisma.pointChargeRequest.findUnique.mockResolvedValueOnce({
      id: 71n,
      cafe_account_id: 61n,
      amount: 10_000n,
      status: PointChargeRequestStatus.CANCELLED,
      expires_at: EXPIRES_AT,
      ledger_transaction_id: null,
      resolution_idempotency_fingerprint: data.resolution_idempotency_fingerprint,
    });
    await expect(
      current.service.resolveRequest({
        requestId: 71n,
        action: 'CANCEL',
        actorUserId: 11n,
        idempotencyKey: 'charge-resolution-replay-1',
      }),
    ).resolves.toEqual(expect.objectContaining({ replayed: true }));

    const invalid = harness();
    invalid.prisma.pointChargeRequest.findUnique.mockResolvedValueOnce({
      id: 71n,
      cafe_account_id: 61n,
      amount: 10_000n,
      status: PointChargeRequestStatus.COMPLETED,
      expires_at: EXPIRES_AT,
      ledger_transaction_id: null,
      resolution_idempotency_fingerprint: data.resolution_idempotency_fingerprint,
    });
    await expect(
      invalid.service.resolveRequest({
        requestId: 71n,
        action: 'CANCEL',
        actorUserId: 11n,
        idempotencyKey: 'charge-invalid-link-1',
      }),
    ).rejects.toBeInstanceOf(PointChargeUnavailableError);
  });

  it('worker는 DB 시각 기준 만료 요청을 EXPIRED·Outbox로 일괄 영속화한다', async () => {
    const current = harness();
    current.tx.pointChargeRequest.findMany.mockResolvedValueOnce([
      waiting({ id: 71n, expires_at: new Date(NOW.getTime() - 2_000) }),
      waiting({ id: 72n, expires_at: new Date(NOW.getTime() - 1_000) }),
    ]);

    await expect(current.service.expireWaiting(25)).resolves.toBe(2);
    expect(current.tx.pointChargeRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: PointChargeRequestStatus.WAITING,
          expires_at: { lte: NOW },
        }),
        take: 25,
      }),
    );
    expect(current.tx.pointChargeRequest.updateMany).toHaveBeenCalledTimes(2);
    expect(current.tx.outboxEvent.create).toHaveBeenCalledTimes(2);
    expect(current.tx.auditLog.create).not.toHaveBeenCalled();
    expect(current.ledger.postInTransaction).not.toHaveBeenCalled();
  });

  it('keeper 직접 충전은 같은 POINT_CHARGE 원장과 감사·Outbox를 기록한다', async () => {
    const current = harness();

    await expect(current.service.directCharge(directInput())).resolves.toEqual({
      cafeAccountId: 61n,
      ledgerTransactionId: 111n,
      walletId: 81n,
      balance: 25_000n,
      version: 3n,
      replayed: false,
    });
    expect(current.ledger.postInTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionType: CafeLedgerTransactionType.POINT_CHARGE,
        walletDelta: 10_000n,
        sourceType: 'DIRECT_POINT_CHARGE',
        sourceId: 61n,
        actorUserId: 12n,
        actorCafeAccountId: 62n,
      }),
      current.tx,
    );
    expect(current.tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(current.tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  it('직접 충전 ledger replay는 감사·추가 Outbox를 중복 기록하지 않는다', async () => {
    const current = harness();
    current.ledger.postInTransaction.mockResolvedValueOnce({
      ledgerTransactionId: 111n,
      walletId: 81n,
      balance: 25_000n,
      version: 3n,
      replayed: true,
    });

    await expect(current.service.directCharge(directInput())).resolves.toEqual(
      expect.objectContaining({ replayed: true }),
    );
    expect(current.tx.auditLog.create).not.toHaveBeenCalled();
    expect(current.tx.outboxEvent.create).not.toHaveBeenCalled();
  });

  it('CAS·고유성·직렬화 경쟁과 DB 장애를 성공으로 바꾸지 않는다', async () => {
    const cas = harness();
    cas.tx.pointChargeRequest.findFirst.mockResolvedValueOnce(waiting());
    cas.tx.pointChargeRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      cas.service.resolveRequest({
        requestId: 71n,
        action: 'CANCEL',
        actorUserId: 11n,
        idempotencyKey: 'charge-cas-1',
      }),
    ).rejects.toBeInstanceOf(PointChargeConflictError);

    const unique = harness();
    unique.prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    await expect(unique.service.createRequest(createInput())).rejects.toBeInstanceOf(
      PointChargeConflictError,
    );

    const serial = harness();
    serial.prisma.$transaction.mockRejectedValueOnce({ code: 'P2034' });
    await expect(serial.service.createRequest(createInput())).rejects.toBeInstanceOf(
      PointChargeConflictError,
    );

    const unavailable = harness();
    const databaseError = new Error('database unavailable');
    unavailable.prisma.pointChargeRequest.findUnique.mockRejectedValueOnce(databaseError);
    await expect(unavailable.service.createRequest(createInput())).rejects.toBe(databaseError);
  });
});
