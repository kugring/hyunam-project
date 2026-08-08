import { CafeAccountType, Prisma, TeamType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  CafeAccountConflictError,
  CafeAccountNotFoundError,
  CafeAccountOwnerUnavailableError,
  CafeAccountPinCollisionError,
} from './cafe-account.errors';
import { CafeAccountLifecycleService } from './cafe-account-lifecycle.service';
import type { PinCredentialService } from './pin-credential.service';

const NOW = new Date('2026-08-04T07:08:09.010Z');

function accountRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 31n,
    account_type: CafeAccountType.USER,
    user_id: 22n,
    team_id: null,
    display_name: '홍길동',
    pin_lookup: 'lookup-875678',
    pin_change_required: true,
    is_keeper: false,
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: {
      findFirst: jest.fn().mockResolvedValue({
        id: 22n,
        name: '홍길동',
        nickname: '길동',
        phone_number: '010-1234-5678',
      }),
    },
    team: {
      findFirst: jest.fn().mockResolvedValue({ id: 23n, team_type: TeamType.WORSHIP }),
    },
    cafeAccount: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 31n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeLedgerAccount: {
      create: jest.fn().mockResolvedValue({ id: 61n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeWallet: {
      create: jest.fn().mockResolvedValue({ id: 71n }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 41n }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 51n }) },
  };
}

function prismaWithTransaction(transaction: object): PrismaService {
  return {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

function pinCredential(randomPins: string[] = ['004321']) {
  const pins = [...randomPins];
  return {
    initialUserPin: jest.fn().mockReturnValue('875678'),
    randomTemporaryPin: jest.fn().mockImplementation(() => pins.shift() ?? '999999'),
    lookup: jest.fn().mockImplementation((pin: string) => `lookup-${pin}`),
    hash: jest.fn().mockImplementation(async (pin: string) => `argon2id-${pin}`),
  } as unknown as jest.Mocked<PinCredentialService>;
}

describe('CafeAccountLifecycleService', () => {
  it('개인 초기 PIN을 hash·lookup만 저장하고 평문은 일회성 결과로만 반환한다', async () => {
    const transaction = transactionHarness();
    const pin = pinCredential();
    const prisma = prismaWithTransaction(transaction);
    const service = new CafeAccountLifecycleService(prisma, pin);

    await expect(
      service.createUserAccount({
        actorUserId: 11n,
        userId: 22n,
        birthYearSuffix: '87',
      }),
    ).resolves.toEqual({
      cafeAccountId: 31n,
      walletId: 71n,
      accountType: CafeAccountType.USER,
      ownerId: 22n,
      displayName: '길동',
      temporaryPin: '875678',
      usedCollisionFallback: false,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(pin.initialUserPin).toHaveBeenCalledWith('87', '010-1234-5678');
    expect(transaction.cafeAccount.create).toHaveBeenCalledWith({
      data: {
        account_type: CafeAccountType.USER,
        user_id: 22n,
        team_id: null,
        display_name: '길동',
        pin_hash: 'argon2id-875678',
        pin_lookup: 'lookup-875678',
        pin_change_required: true,
        is_keeper: false,
      },
      select: { id: true },
    });
    expect(transaction.cafeAccount.create.mock.calls[0][0].data).not.toHaveProperty(
      'temporaryPin',
    );
    expect(transaction.cafeLedgerAccount.create).toHaveBeenCalledWith({
      data: {
        account_type: 'CUSTOMER_WALLET',
        cafe_wallet_id: null,
        name: '길동',
      },
      select: { id: true },
    });
    expect(transaction.cafeWallet.create).toHaveBeenCalledWith({
      data: {
        cafe_account_id: 31n,
        customer_ledger_account_id: 61n,
        balance: 0n,
        version: 0n,
      },
      select: { id: true },
    });
    expect(transaction.cafeLedgerAccount.updateMany).toHaveBeenCalledWith({
      where: {
        id: 61n,
        account_type: 'CUSTOMER_WALLET',
        cafe_wallet_id: null,
        deleted_at: null,
      },
      data: { cafe_wallet_id: 71n },
    });
  });

  it('초기 PIN lookup 충돌 시 CSPRNG 후보로 전환한다', async () => {
    const transaction = transactionHarness();
    transaction.cafeAccount.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 99n })
      .mockResolvedValueOnce(null);
    const pin = pinCredential(['004321']);
    const service = new CafeAccountLifecycleService(
      prismaWithTransaction(transaction),
      pin,
    );

    await expect(
      service.createUserAccount({
        actorUserId: 11n,
        userId: 22n,
        birthYearSuffix: '87',
      }),
    ).resolves.toMatchObject({
      temporaryPin: '004321',
      usedCollisionFallback: true,
    });
    expect(pin.hash).toHaveBeenCalledWith('004321');
  });

  it('Team 계정은 처음부터 CSPRNG PIN을 쓰고 keeper를 false로 고정한다', async () => {
    const transaction = transactionHarness();
    const service = new CafeAccountLifecycleService(
      prismaWithTransaction(transaction),
      pinCredential(['111222']),
    );

    await expect(
      service.createTeamAccount({
        actorUserId: 11n,
        teamId: 23n,
        displayName: ' 주일 찬양팀 ',
      }),
    ).resolves.toMatchObject({
      accountType: CafeAccountType.TEAM,
      ownerId: 23n,
      displayName: '주일 찬양팀',
      temporaryPin: '111222',
    });
    expect(transaction.cafeAccount.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        account_type: CafeAccountType.TEAM,
        user_id: null,
        team_id: 23n,
        is_keeper: false,
      }),
      select: { id: true },
    });
  });

  it('활성 또는 삭제 계정 이력이 있으면 신규 생성하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.cafeAccount.findFirst.mockResolvedValueOnce({ id: 31n, deleted_at: NOW });
    const service = new CafeAccountLifecycleService(
      prismaWithTransaction(transaction),
      pinCredential(),
    );

    await expect(
      service.createUserAccount({
        actorUserId: 11n,
        userId: 22n,
        birthYearSuffix: '87',
      }),
    ).rejects.toThrow('복원 경로');
    expect(transaction.cafeAccount.create).not.toHaveBeenCalled();
  });

  it('활성 owner 또는 actor가 없으면 계정 생성·복원을 막는다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValue(null);
    const service = new CafeAccountLifecycleService(
      prismaWithTransaction(transaction),
      pinCredential(),
    );

    await expect(
      service.createUserAccount({
        actorUserId: 11n,
        userId: 22n,
        birthYearSuffix: '87',
      }),
    ).rejects.toBeInstanceOf(CafeAccountOwnerUnavailableError);
  });

  it('PIN 변경은 전역 lookup 충돌을 거부하고 성공 시 변경 의무를 해제한다', async () => {
    const collisionTransaction = transactionHarness();
    collisionTransaction.cafeAccount.findFirst
      .mockResolvedValueOnce({ id: 31n })
      .mockResolvedValueOnce({ id: 32n });
    await expect(
      new CafeAccountLifecycleService(
        prismaWithTransaction(collisionTransaction),
        pinCredential(),
      ).changePin(31n, '333444'),
    ).rejects.toBeInstanceOf(CafeAccountPinCollisionError);

    const transaction = transactionHarness();
    transaction.cafeAccount.findFirst
      .mockResolvedValueOnce({ id: 31n })
      .mockResolvedValueOnce(null);
    await expect(
      new CafeAccountLifecycleService(
        prismaWithTransaction(transaction),
        pinCredential(),
      ).changePin(31n, '333444'),
    ).resolves.toEqual({ cafeAccountId: 31n, pinChangeRequired: false });
    expect(transaction.cafeAccount.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: null },
      data: {
        pin_hash: 'argon2id-333444',
        pin_lookup: 'lookup-333444',
        pin_change_required: false,
      },
    });
  });

  it('PIN 재발급은 새 임시 PIN과 변경 의무만 저장하고 감사에 PIN을 남기지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.cafeAccount.findFirst
      .mockResolvedValueOnce(accountRecord())
      .mockResolvedValueOnce(null);
    const service = new CafeAccountLifecycleService(
      prismaWithTransaction(transaction),
      pinCredential(['555666']),
    );

    await expect(
      service.reissuePin({ actorUserId: 11n, cafeAccountId: 31n }, NOW),
    ).resolves.toMatchObject({ temporaryPin: '555666' });
    expect(transaction.cafeAccount.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: null },
      data: {
        pin_hash: 'argon2id-555666',
        pin_lookup: 'lookup-555666',
        pin_change_required: true,
      },
    });
    expect(transaction.auditLog.create.mock.calls[0][0].data.metadata).toEqual({
      pinChangeRequired: true,
    });
  });

  it('계정 삭제는 soft-delete와 AuditLog·Outbox를 같은 transaction에 기록한다', async () => {
    const transaction = transactionHarness();
    transaction.cafeAccount.findFirst.mockResolvedValueOnce(accountRecord());
    const service = new CafeAccountLifecycleService(
      prismaWithTransaction(transaction),
      pinCredential(),
    );

    await service.delete({ actorUserId: 11n, cafeAccountId: 31n }, NOW);
    expect(transaction.cafeAccount.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'CAFE_ACCOUNT_DELETED',
        target_id: 31n,
      }),
    });
    expect(transaction.outboxEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ event_type: 'CAFE_ACCOUNT_DELETED' }),
    });
  });

  it('계정 복원은 활성 owner와 owner·PIN 고유성 충돌을 검사한다', async () => {
    const transaction = transactionHarness();
    transaction.cafeAccount.findFirst
      .mockResolvedValueOnce(accountRecord({ deleted_at: NOW }))
      .mockResolvedValueOnce(null);
    const service = new CafeAccountLifecycleService(
      prismaWithTransaction(transaction),
      pinCredential(),
    );

    await service.restore({ actorUserId: 11n, cafeAccountId: 31n }, NOW);
    expect(transaction.cafeAccount.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: { not: null } },
      data: { deleted_at: null },
    });

    const conflictTransaction = transactionHarness();
    conflictTransaction.cafeAccount.findFirst
      .mockResolvedValueOnce(accountRecord({ deleted_at: NOW }))
      .mockResolvedValueOnce({ id: 32n });
    await expect(
      new CafeAccountLifecycleService(
        prismaWithTransaction(conflictTransaction),
        pinCredential(),
      ).restore({ actorUserId: 11n, cafeAccountId: 31n }),
    ).rejects.toBeInstanceOf(CafeAccountConflictError);
  });

  it('없는 계정과 100회 PIN 후보 고갈을 구분한다', async () => {
    const missingTransaction = transactionHarness();
    await expect(
      new CafeAccountLifecycleService(
        prismaWithTransaction(missingTransaction),
        pinCredential(),
      ).delete({ actorUserId: 11n, cafeAccountId: 31n }),
    ).rejects.toBeInstanceOf(CafeAccountNotFoundError);

    const collisionTransaction = transactionHarness();
    collisionTransaction.cafeAccount.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: 99n });
    await expect(
      new CafeAccountLifecycleService(
        prismaWithTransaction(collisionTransaction),
        pinCredential(),
      ).createUserAccount({
        actorUserId: 11n,
        userId: 22n,
        birthYearSuffix: '87',
      }),
    ).rejects.toBeInstanceOf(CafeAccountPinCollisionError);
  });

  it('P2002는 conflict로 정규화하고 다른 DB 오류는 숨기지 않는다', async () => {
    const conflictPrisma = {
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    } as unknown as PrismaService;
    await expect(
      new CafeAccountLifecycleService(conflictPrisma, pinCredential()).createTeamAccount({
        actorUserId: 11n,
        teamId: 23n,
        displayName: '팀',
      }),
    ).rejects.toBeInstanceOf(CafeAccountConflictError);

    const error = new Error('DB_UNAVAILABLE');
    const errorPrisma = {
      $transaction: jest.fn().mockRejectedValue(error),
    } as unknown as PrismaService;
    await expect(
      new CafeAccountLifecycleService(errorPrisma, pinCredential()).createTeamAccount({
        actorUserId: 11n,
        teamId: 23n,
        displayName: '팀',
      }),
    ).rejects.toBe(error);
  });
});
