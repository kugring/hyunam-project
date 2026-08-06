import {
  PermissionGrantSource,
  PermissionScopeType,
  Prisma,
} from '@prisma/client';

import type { PrismaService } from '@/common/database';
import { globalPermissionScope, scopedPermissionScope } from '@/identity/auth';

import {
  PermissionGrantConflictError,
  PermissionGrantForbiddenError,
  PermissionGrantInputError,
  PermissionGrantNotFoundError,
  PermissionGrantScopeUnavailableError,
} from './permission-grant.errors';
import { PermissionGrantLifecycleService } from './permission-grant-lifecycle.service';

const NOW = new Date('2026-08-04T04:05:06.007Z');

function activeUser(id: bigint, level: number) {
  return { id, churchPosition: { authority_level: level } };
}

function manualGrant(overrides: Record<string, unknown> = {}) {
  return {
    id: 71n,
    grantee_user_id: 22n,
    permission_code: 'MEDIA_VIEW',
    scope_type: PermissionScopeType.PRAISE,
    scope_id: 31n,
    can_delegate: false,
    grant_source: PermissionGrantSource.MANUAL,
    granted_by_user_id: 11n,
    ...overrides,
  };
}

function prismaWithTransaction(transaction: object): PrismaService {
  return {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

function grantTransaction(actorLevel = 100) {
  return {
    user: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(activeUser(11n, actorLevel))
        .mockResolvedValueOnce(activeUser(22n, 10)),
    },
    userPermissionGrant: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 71n }),
      updateMany: jest.fn(),
    },
    team: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    praise: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    choir: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    department: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    other: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    resourceFile: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 91n }) },
  };
}

describe('PermissionGrantLifecycleService', () => {
  it('레벨 100은 GLOBAL 재위임 MANUAL grant와 AuditLog를 같은 transaction에서 만든다', async () => {
    const transaction = grantTransaction();
    const prisma = prismaWithTransaction(transaction);
    const service = new PermissionGrantLifecycleService(prisma);

    await expect(
      service.grantManual(
        {
          actorUserId: 11n,
          granteeUserId: 22n,
          permissionCode: 'MEDIA_PUBLISH',
          scope: globalPermissionScope(),
          canDelegate: true,
          reason: '  게시 담당  ',
        },
        NOW,
      ),
    ).resolves.toEqual({
      id: 71n,
      granteeUserId: 22n,
      permissionCode: 'MEDIA_PUBLISH',
      scopeType: PermissionScopeType.GLOBAL,
      scopeId: null,
      canDelegate: true,
      grantedByUserId: 11n,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.userPermissionGrant.create).toHaveBeenCalledWith({
      data: {
        grantee_user_id: 22n,
        permission_code: 'MEDIA_PUBLISH',
        scope_type: PermissionScopeType.GLOBAL,
        scope_id: null,
        can_delegate: true,
        grant_source: PermissionGrantSource.MANUAL,
        granted_by_user_id: 11n,
        reason: '게시 담당',
      },
      select: { id: true },
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actor_user_id: 11n,
        action: 'PERMISSION_GRANT_CREATED',
        target_id: 71n,
        occurred_at: NOW,
        metadata: expect.objectContaining({
          granteeUserId: '22',
          scopeId: null,
          canDelegate: true,
        }),
      }),
    });
  });

  it('레벨 100 미만은 exact scope 작업 재위임권과 권한부여권을 모두 요구한다', async () => {
    const transaction = grantTransaction(90);
    transaction.userPermissionGrant.findFirst
      .mockResolvedValueOnce({ id: 1n })
      .mockResolvedValueOnce({ id: 2n })
      .mockResolvedValueOnce(null);
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await service.grantManual(
      {
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'MEDIA_UPLOAD',
        scope: scopedPermissionScope(PermissionScopeType.PRAISE, 31n),
      },
      NOW,
    );

    expect(transaction.praise.findFirst).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: null },
      select: { id: true },
    });
    expect(transaction.userPermissionGrant.findFirst.mock.calls[0][0].where).toMatchObject({
      grantee_user_id: 11n,
      permission_code: 'MEDIA_UPLOAD',
      can_delegate: true,
      OR: [
        { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
        { scope_type: PermissionScopeType.PRAISE, scope_id: 31n },
      ],
    });
    expect(transaction.userPermissionGrant.findFirst.mock.calls[1][0].where).toMatchObject({
      grantee_user_id: 11n,
      permission_code: 'MEDIA_PERMISSION_GRANT',
    });
  });

  it('작업 재위임권이나 권한부여권 중 하나라도 없으면 부여하지 않는다', async () => {
    const transaction = grantTransaction(90);
    transaction.userPermissionGrant.findFirst
      .mockResolvedValueOnce({ id: 1n })
      .mockResolvedValueOnce(null);
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'MEDIA_VIEW',
        scope: scopedPermissionScope(PermissionScopeType.RESOURCE, 31n),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantForbiddenError);
    expect(transaction.userPermissionGrant.create).not.toHaveBeenCalled();
  });

  it('자기 자신에게는 레벨 100도 권한을 부여할 수 없다', async () => {
    const transaction = grantTransaction();
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 11n,
        permissionCode: 'MEDIA_VIEW',
        scope: globalPermissionScope(),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantForbiddenError);
  });

  it.each([
    { level: 79, permissionCode: 'MEDIA_VIEW' as const },
    { level: 89, permissionCode: 'MEDIA_PUBLISH' as const },
    { level: 99, permissionCode: 'MEDIA_PERMISSION_GRANT' as const },
  ])('$permissionCode 최소 레벨 미만인 $level은 거부한다', async ({ level, permissionCode }) => {
    const transaction = grantTransaction(level);
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode,
        scope: scopedPermissionScope(PermissionScopeType.PRAISE, 31n),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantForbiddenError);
  });

  it('레벨 100 미만의 GLOBAL 또는 can_delegate 부여를 거부한다', async () => {
    const transaction = grantTransaction(90);
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'MEDIA_VIEW',
        scope: globalPermissionScope(),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantForbiddenError);
    expect(transaction.praise.findFirst).not.toHaveBeenCalled();
  });

  it('삭제되었거나 없는 scope target은 grant 전에 거부한다', async () => {
    const transaction = grantTransaction();
    transaction.choir.findFirst.mockResolvedValueOnce(null);
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'MEDIA_VIEW',
        scope: scopedPermissionScope(PermissionScopeType.CHOIR, 31n),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantScopeUnavailableError);
  });

  it('ORG_MANAGE의 TEAM scope는 DB 조회 전에 거부한다', async () => {
    const transaction = grantTransaction();
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'ORG_MANAGE',
        scope: scopedPermissionScope(PermissionScopeType.TEAM, 31n),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantInputError);
    expect(transaction.user.findFirst).not.toHaveBeenCalled();
  });

  it('동일한 활성 MANUAL grant가 있으면 명시적 conflict를 반환한다', async () => {
    const transaction = grantTransaction();
    transaction.userPermissionGrant.findFirst.mockResolvedValueOnce({ id: 70n });
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'MEDIA_VIEW',
        scope: globalPermissionScope(),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantConflictError);
  });

  it('동시 생성 P2002도 동일한 conflict로 정규화한다', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    } as unknown as PrismaService;

    await expect(
      new PermissionGrantLifecycleService(prisma).grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'MEDIA_VIEW',
        scope: globalPermissionScope(),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantConflictError);
  });

  it('원 부여자는 MANUAL grant를 soft-delete하고 감사 로그를 남긴다', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const auditCreate = jest.fn().mockResolvedValue({ id: 99n });
    const transaction = {
      user: { findFirst: jest.fn().mockResolvedValue(activeUser(11n, 80)) },
      userPermissionGrant: {
        findFirst: jest.fn().mockResolvedValue(manualGrant()),
        updateMany,
      },
      auditLog: { create: auditCreate },
    };
    const prisma = prismaWithTransaction(transaction);

    await expect(
      new PermissionGrantLifecycleService(prisma).revokeManual(
        { actorUserId: 11n, permissionGrantId: 71n },
        NOW,
      ),
    ).resolves.toBeUndefined();
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 71n,
        grant_source: PermissionGrantSource.MANUAL,
        deleted_at: null,
      },
      data: { deleted_at: NOW, revoked_by_user_id: 11n },
    });
    expect(auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'PERMISSION_GRANT_REVOKED',
        target_id: 71n,
        metadata: expect.objectContaining({
          granteeUserId: '22',
          scopeId: '31',
          grantedByUserId: '11',
        }),
      }),
    });
  });

  it('원 부여자가 아니어도 현재 레벨 100이면 MANUAL grant를 회수한다', async () => {
    const transaction = {
      user: { findFirst: jest.fn().mockResolvedValue(activeUser(99n, 100)) },
      userPermissionGrant: {
        findFirst: jest.fn().mockResolvedValue(manualGrant()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    await expect(
      new PermissionGrantLifecycleService(prismaWithTransaction(transaction)).revokeManual({
        actorUserId: 99n,
        permissionGrantId: 71n,
      }),
    ).resolves.toBeUndefined();
  });

  it('원 부여자가 아닌 레벨 100 미만은 회수할 수 없다', async () => {
    const transaction = {
      user: { findFirst: jest.fn().mockResolvedValue(activeUser(99n, 90)) },
      userPermissionGrant: {
        findFirst: jest.fn().mockResolvedValue(manualGrant()),
        updateMany: jest.fn(),
      },
    };

    await expect(
      new PermissionGrantLifecycleService(prismaWithTransaction(transaction)).revokeManual({
        actorUserId: 99n,
        permissionGrantId: 71n,
      }),
    ).rejects.toBeInstanceOf(PermissionGrantForbiddenError);
  });

  it('ORG_LEADER grant는 MANUAL 회수 경로가 변경하지 않는다', async () => {
    const transaction = {
      user: { findFirst: jest.fn().mockResolvedValue(activeUser(11n, 100)) },
      userPermissionGrant: {
        findFirst: jest.fn().mockResolvedValue(
          manualGrant({ grant_source: PermissionGrantSource.ORG_LEADER }),
        ),
        updateMany: jest.fn(),
      },
    };

    await expect(
      new PermissionGrantLifecycleService(prismaWithTransaction(transaction)).revokeManual({
        actorUserId: 11n,
        permissionGrantId: 71n,
      }),
    ).rejects.toBeInstanceOf(PermissionGrantForbiddenError);
    expect(transaction.userPermissionGrant.updateMany).not.toHaveBeenCalled();
  });

  it('활성 grant가 없으면 not found, CAS가 지면 conflict를 반환한다', async () => {
    const missingTransaction = {
      user: { findFirst: jest.fn().mockResolvedValue(activeUser(11n, 100)) },
      userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      new PermissionGrantLifecycleService(prismaWithTransaction(missingTransaction)).revokeManual({
        actorUserId: 11n,
        permissionGrantId: 71n,
      }),
    ).rejects.toBeInstanceOf(PermissionGrantNotFoundError);

    const racedTransaction = {
      user: { findFirst: jest.fn().mockResolvedValue(activeUser(11n, 100)) },
      userPermissionGrant: {
        findFirst: jest.fn().mockResolvedValue(manualGrant()),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    await expect(
      new PermissionGrantLifecycleService(prismaWithTransaction(racedTransaction)).revokeManual({
        actorUserId: 11n,
        permissionGrantId: 71n,
      }),
    ).rejects.toBeInstanceOf(PermissionGrantConflictError);
  });

  it('P2002 이외 DB 오류는 숨기지 않는다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(error),
    } as unknown as PrismaService;

    await expect(
      new PermissionGrantLifecycleService(prisma).grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'MEDIA_VIEW',
        scope: globalPermissionScope(),
      }),
    ).rejects.toBe(error);
  });

  it('LEDGER_ADJUST는 GLOBAL scope만 허용한다', async () => {
    const transaction = grantTransaction(100);
    const service = new PermissionGrantLifecycleService(prismaWithTransaction(transaction));

    await expect(
      service.grantManual({
        actorUserId: 11n,
        granteeUserId: 22n,
        permissionCode: 'LEDGER_ADJUST',
        scope: scopedPermissionScope(PermissionScopeType.PRAISE, 31n),
      }),
    ).rejects.toBeInstanceOf(PermissionGrantInputError);
    expect(transaction.userPermissionGrant.create).not.toHaveBeenCalled();
  });
});
