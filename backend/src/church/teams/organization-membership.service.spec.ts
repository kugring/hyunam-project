import {
  ChoirVoicePart,
  PermissionGrantSource,
  PermissionScopeType,
  Prisma,
  TeamType,
} from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  OrganizationMembershipConflictError,
  OrganizationMembershipForbiddenError,
  OrganizationMembershipInputError,
  OrganizationMembershipInvariantError,
  OrganizationMembershipNotFoundError,
} from './organization-membership.errors';
import { OrganizationMembershipService } from './organization-membership.service';

const NOW = new Date('2026-08-04T06:07:08.009Z');

function organizationRecord(type: TeamType) {
  return {
    id: 31n,
    team: { id: 21n, team_type: type, deleted_at: null },
  };
}

function memberRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 41n,
    user_id: 22n,
    is_leader: false,
    deleted_at: null,
    ...overrides,
  };
}

function leaderGrant() {
  return {
    id: 51n,
    grantee_user_id: 22n,
    permission_code: 'ORG_MANAGE',
    scope_type: PermissionScopeType.PRAISE,
    scope_id: 31n,
    can_delegate: false,
    grant_source: PermissionGrantSource.ORG_LEADER,
    granted_by_user_id: 11n,
  };
}

function membershipDelegate() {
  return {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: 41n }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
}

function transactionHarness() {
  return {
    praise: { findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.PRAISE)) },
    choir: { findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.CHOIR)) },
    department: {
      findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.DEPARTMENT)),
    },
    other: { findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.OTHER)) },
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    userPermissionGrant: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({ id: 12n })
        .mockResolvedValueOnce(null),
      create: jest.fn().mockResolvedValue({ id: 51n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 61n }) },
    praiseMember: membershipDelegate(),
    choirMember: membershipDelegate(),
    departmentMember: membershipDelegate(),
    otherMember: membershipDelegate(),
  };
}

function prismaWithTransaction(transaction: object): PrismaService {
  return {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

describe('OrganizationMembershipService', () => {
  it('Praise 구성원을 조직별 행에 추가하고 빈 part를 null로 정규화한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new OrganizationMembershipService(prisma);

    await expect(
      service.add(
        {
          actorUserId: 11n,
          organizationId: 31n,
          userId: 22n,
          type: TeamType.PRAISE,
          part: ' ',
          joinedAt: NOW,
        },
        NOW,
      ),
    ).resolves.toEqual({
      membershipId: 41n,
      organizationId: 31n,
      userId: 22n,
      type: TeamType.PRAISE,
      isLeader: false,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.praiseMember.create).toHaveBeenCalledWith({
      data: {
        praise_id: 31n,
        user_id: 22n,
        part: null,
        is_leader: false,
        joined_at: NOW,
      },
      select: { id: true },
    });
    expect(transaction.userPermissionGrant.create).not.toHaveBeenCalled();
  });

  it('Choir 리더 추가는 구성원 행·ORG_LEADER grant·AuditLog를 원자 생성한다', async () => {
    const transaction = transactionHarness();
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.add(
      {
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.CHOIR,
        voicePart: ChoirVoicePart.CONDUCTOR,
        isConductor: true,
        isLeader: true,
      },
      NOW,
    );

    expect(transaction.choirMember.create).toHaveBeenCalledWith({
      data: {
        choir_id: 31n,
        user_id: 22n,
        voice_part: ChoirVoicePart.CONDUCTOR,
        is_conductor: true,
        is_accompanist: false,
        is_leader: true,
        joined_at: null,
      },
      select: { id: true },
    });
    expect(transaction.userPermissionGrant.create).toHaveBeenCalledWith({
      data: {
        grantee_user_id: 22n,
        permission_code: 'ORG_MANAGE',
        scope_type: PermissionScopeType.CHOIR,
        scope_id: 31n,
        can_delegate: false,
        grant_source: PermissionGrantSource.ORG_LEADER,
        granted_by_user_id: 11n,
        reason: '조직 리더 자동 동기화',
      },
      select: { id: true },
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'PERMISSION_GRANT_CREATED',
        target_id: 51n,
        occurred_at: NOW,
        metadata: expect.objectContaining({
          granteeUserId: '22',
          scopeType: PermissionScopeType.CHOIR,
          scopeId: '31',
          grantSource: PermissionGrantSource.ORG_LEADER,
        }),
      }),
    });
  });

  it('Department·Other 역할 필드는 trim하고 100자를 넘기지 않는다', async () => {
    const transaction = transactionHarness();
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.add({
      actorUserId: 11n,
      organizationId: 31n,
      userId: 22n,
      type: TeamType.DEPARTMENT,
      role: '  교사  ',
    });
    expect(transaction.departmentMember.create).toHaveBeenCalledWith({
      data: {
        department_id: 31n,
        user_id: 22n,
        role: '교사',
        is_leader: false,
      },
      select: { id: true },
    });

    const invalidTransaction = transactionHarness();
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(invalidTransaction)).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.OTHER,
        role: 'a'.repeat(101),
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipInputError);
    expect(invalidTransaction.other.findFirst).not.toHaveBeenCalled();
  });

  it('활성 또는 삭제 이력이 있으면 새 행을 만들지 않고 restore를 요구한다', async () => {
    const activeTransaction = transactionHarness();
    activeTransaction.praiseMember.findFirst.mockResolvedValueOnce({
      id: 41n,
      deleted_at: null,
    });
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(activeTransaction)).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipConflictError);

    const deletedTransaction = transactionHarness();
    deletedTransaction.praiseMember.findFirst.mockResolvedValueOnce({
      id: 41n,
      deleted_at: NOW,
    });
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(deletedTransaction)).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toThrow('복귀 경로');
  });

  it('삭제 조직·삭제 User·권한 없음은 구성원 변경을 막는다', async () => {
    const organizationMissing = transactionHarness();
    organizationMissing.praise.findFirst.mockResolvedValueOnce(null);
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(organizationMissing)).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipNotFoundError);

    const grantMissing = transactionHarness();
    grantMissing.userPermissionGrant.findFirst.mockReset().mockResolvedValue(null);
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(grantMissing)).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipForbiddenError);
  });

  it('actor가 자기 자신을 새 리더로 추가하지 못한다', async () => {
    const transaction = transactionHarness();
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await expect(
      service.add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 11n,
        type: TeamType.PRAISE,
        isLeader: true,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipForbiddenError);
    expect(transaction.praiseMember.create).not.toHaveBeenCalled();
  });

  it('기존 구성원을 리더로 지정하면 is_leader와 ORG_LEADER grant를 함께 만든다', async () => {
    const transaction = transactionHarness();
    transaction.praiseMember.findFirst.mockResolvedValueOnce(memberRecord());
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.setLeader(
      {
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
        isLeader: true,
      },
      NOW,
    );

    expect(transaction.praiseMember.updateMany).toHaveBeenCalledWith({
      where: { id: 41n, deleted_at: null },
      data: { is_leader: true },
    });
    expect(transaction.userPermissionGrant.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          grant_source: PermissionGrantSource.ORG_LEADER,
          scope_type: PermissionScopeType.PRAISE,
        }),
      }),
    );
  });

  it('이미 동기화된 리더 지정은 grant를 중복 생성하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.praiseMember.findFirst.mockResolvedValueOnce(
      memberRecord({ is_leader: true }),
    );
    transaction.userPermissionGrant.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 12n })
      .mockResolvedValueOnce(leaderGrant());
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.setLeader({
      actorUserId: 11n,
      organizationId: 31n,
      membershipId: 41n,
      type: TeamType.PRAISE,
      isLeader: true,
    });

    expect(transaction.praiseMember.updateMany).not.toHaveBeenCalled();
    expect(transaction.userPermissionGrant.create).not.toHaveBeenCalled();
    expect(transaction.auditLog.create).not.toHaveBeenCalled();
  });

  it('리더 해제는 ORG_LEADER만 soft-delete하고 회수 AuditLog를 남긴다', async () => {
    const transaction = transactionHarness();
    transaction.praiseMember.findFirst.mockResolvedValueOnce(
      memberRecord({ is_leader: true }),
    );
    transaction.userPermissionGrant.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 12n })
      .mockResolvedValueOnce(leaderGrant());
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.setLeader(
      {
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
        isLeader: false,
      },
      NOW,
    );

    expect(transaction.userPermissionGrant.updateMany).toHaveBeenCalledWith({
      where: {
        id: 51n,
        grant_source: PermissionGrantSource.ORG_LEADER,
        deleted_at: null,
      },
      data: { deleted_at: NOW, revoked_by_user_id: 11n },
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'PERMISSION_GRANT_REVOKED',
        target_id: 51n,
        metadata: expect.objectContaining({
          granteeUserId: '22',
          grantedByUserId: '11',
        }),
      }),
    });
  });

  it('구성원 제외는 행을 soft-delete하고 남은 ORG_LEADER grant도 회수한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseMember.findFirst.mockResolvedValueOnce(
      memberRecord({ is_leader: true }),
    );
    transaction.userPermissionGrant.findFirst
      .mockReset()
      .mockResolvedValueOnce({ id: 12n })
      .mockResolvedValueOnce(leaderGrant());
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.remove(
      {
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
      },
      NOW,
    );

    expect(transaction.praiseMember.updateMany).toHaveBeenCalledWith({
      where: { id: 41n, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction.userPermissionGrant.updateMany).toHaveBeenCalledTimes(1);
  });

  it('삭제 구성원 복귀는 같은 행을 CAS 복원하고 활성 중복을 검사한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseMember.findFirst
      .mockResolvedValueOnce(memberRecord({ deleted_at: NOW }))
      .mockResolvedValueOnce(null);
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.restore(
      {
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
      },
      NOW,
    );

    expect(transaction.praiseMember.updateMany).toHaveBeenCalledWith({
      where: { id: 41n, deleted_at: { not: null } },
      data: { deleted_at: null },
    });

    const duplicateTransaction = transactionHarness();
    duplicateTransaction.praiseMember.findFirst
      .mockResolvedValueOnce(memberRecord({ deleted_at: NOW }))
      .mockResolvedValueOnce({ id: 42n });
    await expect(
      new OrganizationMembershipService(
        prismaWithTransaction(duplicateTransaction),
      ).restore({
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipConflictError);
  });

  it('리더 상태 복귀는 ORG_LEADER grant를 재생성하고 자기 복귀는 막는다', async () => {
    const transaction = transactionHarness();
    transaction.praiseMember.findFirst
      .mockResolvedValueOnce(memberRecord({ is_leader: true, deleted_at: NOW }))
      .mockResolvedValueOnce(null);
    const service = new OrganizationMembershipService(prismaWithTransaction(transaction));

    await service.restore(
      {
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
      },
      NOW,
    );
    expect(transaction.userPermissionGrant.create).toHaveBeenCalledTimes(1);

    const selfTransaction = transactionHarness();
    selfTransaction.praiseMember.findFirst
      .mockResolvedValueOnce(
        memberRecord({ user_id: 11n, is_leader: true, deleted_at: NOW }),
      )
      .mockResolvedValueOnce(null);
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(selfTransaction)).restore({
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipForbiddenError);
  });

  it('Team 유형 불일치와 없는 구성원은 fail-closed한다', async () => {
    const invalidTeam = transactionHarness();
    invalidTeam.praise.findFirst.mockResolvedValueOnce({
      id: 31n,
      team: { id: 21n, team_type: TeamType.CHOIR, deleted_at: null },
    });
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(invalidTeam)).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipInvariantError);

    const missingMember = transactionHarness();
    await expect(
      new OrganizationMembershipService(prismaWithTransaction(missingMember)).remove({
        actorUserId: 11n,
        organizationId: 31n,
        membershipId: 41n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipNotFoundError);
  });

  it('P2002는 conflict로 정규화하고 다른 DB 오류는 숨기지 않는다', async () => {
    const conflictPrisma = {
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    } as unknown as PrismaService;
    await expect(
      new OrganizationMembershipService(conflictPrisma).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(OrganizationMembershipConflictError);

    const error = new Error('DB_UNAVAILABLE');
    const errorPrisma = {
      $transaction: jest.fn().mockRejectedValue(error),
    } as unknown as PrismaService;
    await expect(
      new OrganizationMembershipService(errorPrisma).add({
        actorUserId: 11n,
        organizationId: 31n,
        userId: 22n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBe(error);
  });
});
