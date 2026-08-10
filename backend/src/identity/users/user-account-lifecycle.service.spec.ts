import { CafeAccountType, Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  UserAccountLifecycleConflictError,
  UserAccountLifecycleForbiddenError,
  UserAccountLifecycleNotFoundError,
} from './user-account-lifecycle.errors';
import { UserAccountLifecycleService } from './user-account-lifecycle.service';

const DELETED_AT = new Date('2026-08-04T08:09:10.011Z');
const RESTORED_AT = new Date('2026-08-04T09:10:11.012Z');

function linkedAccount(overrides: Record<string, unknown> = {}) {
  return {
    id: 31n,
    account_type: CafeAccountType.USER,
    user_id: 22n,
    pin_lookup: 'a'.repeat(64),
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({ churchPosition: { authority_level: 100 } })
        .mockResolvedValueOnce({ id: 22n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    userSession: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
    cafeAccount: {
      findMany: jest.fn().mockResolvedValue([linkedAccount()]),
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
    outboxEvent: { create: jest.fn().mockResolvedValue({}) },
  };
}

function prismaWithTransaction(transaction: object): PrismaService {
  return {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

describe('UserAccountLifecycleService', () => {
  it('레벨 100 actor가 User·활성 세션·개인 USER 계정을 같은 시각에 삭제한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new UserAccountLifecycleService(prisma);

    await service.deleteUser({ actorUserId: 11n, targetUserId: 22n }, DELETED_AT);

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.userSession.updateMany).toHaveBeenCalledWith({
      where: { user_id: 22n, deleted_at: null },
      data: { deleted_at: DELETED_AT },
    });
    expect(transaction.cafeAccount.findMany).toHaveBeenCalledWith({
      where: {
        account_type: CafeAccountType.USER,
        user_id: 22n,
        deleted_at: null,
      },
      select: {
        id: true,
        account_type: true,
        user_id: true,
        pin_lookup: true,
      },
    });
    expect(transaction.cafeAccount.updateMany).toHaveBeenCalledWith({
      where: {
        account_type: CafeAccountType.USER,
        user_id: 22n,
        deleted_at: null,
      },
      data: { deleted_at: DELETED_AT },
    });
  });

  it('User와 개인 계정 삭제 AuditLog·Outbox에는 BIGINT 문자열만 넣는다', async () => {
    const transaction = transactionHarness();
    await new UserAccountLifecycleService(prismaWithTransaction(transaction)).deleteUser(
      { actorUserId: 11n, targetUserId: 22n },
      DELETED_AT,
    );

    expect(transaction.auditLog.create).toHaveBeenNthCalledWith(1, {
      data: expect.objectContaining({
        action: 'USER_DELETED',
        target_id: 22n,
        metadata: { linkedCafeAccountCount: 1 },
      }),
    });
    expect(transaction.outboxEvent.create).toHaveBeenNthCalledWith(1, {
      data: expect.objectContaining({
        event_type: 'USER_DELETED',
        payload: { userId: '22', occurredAt: DELETED_AT.toISOString() },
      }),
    });
    expect(transaction.outboxEvent.create).toHaveBeenNthCalledWith(2, {
      data: expect.objectContaining({
        event_type: 'CAFE_ACCOUNT_DELETED',
        payload: expect.objectContaining({ cafeAccountId: '31' }),
      }),
    });
  });

  it('현재 직책 레벨 100 미만은 대상 User를 조회하기 전에 거부한다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst
      .mockReset()
      .mockResolvedValueOnce({ churchPosition: { authority_level: 90 } });

    await expect(
      new UserAccountLifecycleService(prismaWithTransaction(transaction)).deleteUser({
        actorUserId: 11n,
        targetUserId: 22n,
      }),
    ).rejects.toBeInstanceOf(UserAccountLifecycleForbiddenError);
    expect(transaction.user.findFirst).toHaveBeenCalledTimes(1);
  });

  it('User 복원은 User 삭제 시각이 같은 개인 계정만 자동 복원하고 세션은 건드리지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst
      .mockReset()
      .mockResolvedValueOnce({ churchPosition: { authority_level: 100 } })
      .mockResolvedValueOnce({ id: 22n, deleted_at: DELETED_AT });
    const service = new UserAccountLifecycleService(prismaWithTransaction(transaction));

    await service.restoreUser(
      { actorUserId: 11n, targetUserId: 22n },
      RESTORED_AT,
    );

    expect(transaction.cafeAccount.findMany).toHaveBeenCalledWith({
      where: {
        account_type: CafeAccountType.USER,
        user_id: 22n,
        deleted_at: DELETED_AT,
      },
      select: expect.any(Object),
    });
    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: { id: 22n, deleted_at: DELETED_AT },
      data: { deleted_at: null },
    });
    expect(transaction.cafeAccount.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: DELETED_AT },
      data: { deleted_at: null },
    });
    expect(transaction.userSession.updateMany).not.toHaveBeenCalled();
  });

  it('먼저 별도 중지되어 삭제 시각이 다른 개인 계정은 User와 함께 복원하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst
      .mockReset()
      .mockResolvedValueOnce({ churchPosition: { authority_level: 100 } })
      .mockResolvedValueOnce({ id: 22n, deleted_at: DELETED_AT });
    transaction.cafeAccount.findMany.mockResolvedValueOnce([]);
    transaction.cafeAccount.updateMany.mockClear();

    await new UserAccountLifecycleService(prismaWithTransaction(transaction)).restoreUser(
      { actorUserId: 11n, targetUserId: 22n },
      RESTORED_AT,
    );

    expect(transaction.cafeAccount.updateMany).not.toHaveBeenCalled();
    expect(transaction.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('활성 소유자·PIN 충돌이나 복수 연동 계정이 있으면 전체 복원을 실패시킨다', async () => {
    const conflictTransaction = transactionHarness();
    conflictTransaction.user.findFirst
      .mockReset()
      .mockResolvedValueOnce({ churchPosition: { authority_level: 100 } })
      .mockResolvedValueOnce({ id: 22n, deleted_at: DELETED_AT });
    conflictTransaction.cafeAccount.findFirst.mockResolvedValueOnce({ id: 99n });
    await expect(
      new UserAccountLifecycleService(prismaWithTransaction(conflictTransaction)).restoreUser({
        actorUserId: 11n,
        targetUserId: 22n,
      }),
    ).rejects.toBeInstanceOf(UserAccountLifecycleConflictError);
    expect(conflictTransaction.user.updateMany).not.toHaveBeenCalled();

    const multipleTransaction = transactionHarness();
    multipleTransaction.user.findFirst
      .mockReset()
      .mockResolvedValueOnce({ churchPosition: { authority_level: 100 } })
      .mockResolvedValueOnce({ id: 22n, deleted_at: DELETED_AT });
    multipleTransaction.cafeAccount.findMany.mockResolvedValueOnce([
      linkedAccount(),
      linkedAccount({ id: 32n }),
    ]);
    await expect(
      new UserAccountLifecycleService(prismaWithTransaction(multipleTransaction)).restoreUser({
        actorUserId: 11n,
        targetUserId: 22n,
      }),
    ).rejects.toBeInstanceOf(UserAccountLifecycleConflictError);
  });

  it('없는 활성·삭제 User는 명시적 not found를 반환한다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst
      .mockReset()
      .mockResolvedValueOnce({ churchPosition: { authority_level: 100 } })
      .mockResolvedValueOnce(null);

    await expect(
      new UserAccountLifecycleService(prismaWithTransaction(transaction)).deleteUser({
        actorUserId: 11n,
        targetUserId: 22n,
      }),
    ).rejects.toBeInstanceOf(UserAccountLifecycleNotFoundError);
  });

  it('P2002는 conflict로 정규화하고 다른 DB 오류는 숨기지 않는다', async () => {
    const conflictPrisma = {
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    } as unknown as PrismaService;
    await expect(
      new UserAccountLifecycleService(conflictPrisma).restoreUser({
        actorUserId: 11n,
        targetUserId: 22n,
      }),
    ).rejects.toBeInstanceOf(UserAccountLifecycleConflictError);

    const error = new Error('DB_UNAVAILABLE');
    const errorPrisma = {
      $transaction: jest.fn().mockRejectedValue(error),
    } as unknown as PrismaService;
    await expect(
      new UserAccountLifecycleService(errorPrisma).deleteUser({
        actorUserId: 11n,
        targetUserId: 22n,
      }),
    ).rejects.toBe(error);
  });
});
