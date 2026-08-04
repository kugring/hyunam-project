import {
  DepartmentCategory,
  PermissionScopeType,
  Prisma,
  TeamType,
} from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  TeamOrganizationConflictError,
  TeamOrganizationForbiddenError,
  TeamOrganizationInputError,
  TeamOrganizationInvariantError,
  TeamOrganizationNotFoundError,
} from './team-organization.errors';
import { TeamOrganizationService } from './team-organization.service';

const NOW = new Date('2026-08-04T05:06:07.008Z');

function organizationRecord(type: TeamType, deleted = false) {
  return {
    id: 31n,
    team_id: 21n,
    team: { id: 21n, team_type: type, deleted_at: deleted ? NOW : null },
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 12n }) },
    team: {
      create: jest.fn().mockResolvedValue({ id: 21n }),
      findFirst: jest.fn().mockResolvedValue({ id: 21n, team_type: TeamType.PRAISE }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    praise: {
      create: jest.fn().mockResolvedValue({ id: 31n }),
      findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.PRAISE)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    },
    choir: {
      create: jest.fn().mockResolvedValue({ id: 32n }),
      findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.CHOIR)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    },
    department: {
      create: jest.fn().mockResolvedValue({ id: 33n }),
      findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.DEPARTMENT)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    },
    other: {
      create: jest.fn().mockResolvedValue({ id: 34n }),
      findFirst: jest.fn().mockResolvedValue(organizationRecord(TeamType.OTHER)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    },
  };
}

function prismaWithTransaction(transaction: object): PrismaService {
  return {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
}

describe('TeamOrganizationService', () => {
  it('GLOBAL ORG_MANAGE를 재검증하고 Team+Praise를 Serializable transaction에서 만든다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWithTransaction(transaction);
    const service = new TeamOrganizationService(prisma);

    await expect(
      service.create({
        actorUserId: 11n,
        type: TeamType.PRAISE,
        name: '  주일 찬양팀  ',
        description: '  오전 예배  ',
      }),
    ).resolves.toEqual({ teamId: 21n, organizationId: 31n, type: TeamType.PRAISE });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: 11n,
        permission_code: 'ORG_MANAGE',
        deleted_at: null,
        scope_type: PermissionScopeType.GLOBAL,
        scope_id: null,
      },
      select: { id: true },
    });
    expect(transaction.team.create).toHaveBeenCalledWith({
      data: { team_type: TeamType.PRAISE },
      select: { id: true },
    });
    expect(transaction.praise.create).toHaveBeenCalledWith({
      data: { team_id: 21n, name: '주일 찬양팀', description: '오전 예배' },
      select: { id: true },
    });
  });

  it('Department 고유 필드를 정규화해 특화 행에만 저장한다', async () => {
    const transaction = transactionHarness();
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.create({
        actorUserId: 11n,
        type: TeamType.DEPARTMENT,
        name: ' 교회학교 ',
        category: DepartmentCategory.CHURCH_SCHOOL,
        description: ' ',
        contact: ' 010-1234-5678 ',
        sortOrder: 10,
      }),
    ).resolves.toEqual({ teamId: 21n, organizationId: 33n, type: TeamType.DEPARTMENT });
    expect(transaction.department.create).toHaveBeenCalledWith({
      data: {
        team_id: 21n,
        name: '교회학교',
        description: null,
        category: DepartmentCategory.CHURCH_SCHOOL,
        contact: '010-1234-5678',
        sort_order: 10,
      },
      select: { id: true },
    });
  });

  it('삭제 actor 또는 GLOBAL grant가 없으면 Team을 만들지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValueOnce(null);
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.create({
        actorUserId: 11n,
        type: TeamType.OTHER,
        name: '기타 조직',
      }),
    ).rejects.toBeInstanceOf(TeamOrganizationForbiddenError);
    expect(transaction.team.create).not.toHaveBeenCalled();
  });

  it.each([
    { name: ' ', sortOrder: 0 },
    { name: 'a'.repeat(151), sortOrder: 0 },
    { name: '부서', sortOrder: Number.MAX_SAFE_INTEGER },
  ])('잘못된 생성 입력은 DB 접근 전에 거부한다', async ({ name, sortOrder }) => {
    const transaction = transactionHarness();
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.create({
        actorUserId: 11n,
        type: TeamType.DEPARTMENT,
        name,
        category: DepartmentCategory.AGENCY,
        sortOrder,
      }),
    ).rejects.toBeInstanceOf(TeamOrganizationInputError);
    expect(transaction.user.findFirst).not.toHaveBeenCalled();
  });

  it('조직 수정은 해당 exact scope 또는 GLOBAL grant를 요구한다', async () => {
    const transaction = transactionHarness();
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await service.update({
      actorUserId: 11n,
      organizationId: 31n,
      type: TeamType.PRAISE,
      name: ' 새 이름 ',
      description: ' ',
    });

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: 11n,
        permission_code: 'ORG_MANAGE',
        deleted_at: null,
        OR: [
          { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
          { scope_type: PermissionScopeType.PRAISE, scope_id: 31n },
        ],
      },
      select: { id: true },
    });
    expect(transaction.praise.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: null },
      data: { name: '새 이름', description: null },
    });
  });

  it('수정 필드가 없으면 조회하지 않고 거부한다', async () => {
    const transaction = transactionHarness();
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.update({
        actorUserId: 11n,
        organizationId: 31n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(TeamOrganizationInputError);
    expect(transaction.praise.findFirst).not.toHaveBeenCalled();
  });

  it('Team team_type과 특화 유형이 어긋나면 변경하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.praise.findFirst.mockResolvedValueOnce({
      ...organizationRecord(TeamType.PRAISE),
      team: { id: 21n, team_type: TeamType.CHOIR, deleted_at: null },
    });
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.update({
        actorUserId: 11n,
        organizationId: 31n,
        type: TeamType.PRAISE,
        name: '새 이름',
      }),
    ).rejects.toBeInstanceOf(TeamOrganizationInvariantError);
    expect(transaction.praise.updateMany).not.toHaveBeenCalled();
  });

  it('삭제는 특화 행과 Team만 같은 시각에 soft-delete한다', async () => {
    const transaction = transactionHarness();
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await service.delete(
      { actorUserId: 11n, organizationId: 31n, type: TeamType.PRAISE },
      NOW,
    );

    expect(transaction.praise.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction.team.updateMany).toHaveBeenCalledWith({
      where: { id: 21n, team_type: TeamType.PRAISE, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction).not.toHaveProperty('praiseMember');
  });

  it('삭제 CAS 중 하나라도 지면 전체 conflict로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.team.updateMany.mockResolvedValueOnce({ count: 0 });
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.delete(
        { actorUserId: 11n, organizationId: 31n, type: TeamType.PRAISE },
        NOW,
      ),
    ).rejects.toBeInstanceOf(TeamOrganizationConflictError);
  });

  it('복원은 네 특화 테이블에 활성 행이 없을 때 Team+요청 행만 되살린다', async () => {
    const transaction = transactionHarness();
    transaction.praise.findFirst.mockResolvedValueOnce(
      organizationRecord(TeamType.PRAISE, true),
    );
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await service.restore({
      actorUserId: 11n,
      organizationId: 31n,
      type: TeamType.PRAISE,
    });

    expect(transaction.team.updateMany).toHaveBeenCalledWith({
      where: {
        id: 21n,
        team_type: TeamType.PRAISE,
        deleted_at: { not: null },
      },
      data: { deleted_at: null },
    });
    expect(transaction.praise.updateMany).toHaveBeenCalledWith({
      where: { id: 31n, deleted_at: { not: null } },
      data: { deleted_at: null },
    });
  });

  it('복원할 Team에 다른 활성 특화 행이 있으면 전체를 거부한다', async () => {
    const transaction = transactionHarness();
    transaction.praise.findFirst.mockResolvedValueOnce(
      organizationRecord(TeamType.PRAISE, true),
    );
    transaction.choir.count.mockResolvedValueOnce(1);
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.restore({
        actorUserId: 11n,
        organizationId: 31n,
        type: TeamType.PRAISE,
      }),
    ).rejects.toBeInstanceOf(TeamOrganizationConflictError);
    expect(transaction.team.updateMany).not.toHaveBeenCalled();
  });

  it('요청 상태의 조직이 없으면 명시적 not found를 반환한다', async () => {
    const transaction = transactionHarness();
    transaction.other.findFirst.mockResolvedValueOnce(null);
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(
      service.delete({
        actorUserId: 11n,
        organizationId: 34n,
        type: TeamType.OTHER,
      }),
    ).rejects.toBeInstanceOf(TeamOrganizationNotFoundError);
  });

  it('활성 Team은 matching 특화 행 정확히 하나일 때만 무결성 검사를 통과한다', async () => {
    const transaction = transactionHarness();
    transaction.praise.count.mockResolvedValueOnce(1);
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(service.verifyActiveTeam(21n)).resolves.toEqual({
      teamId: 21n,
      type: TeamType.PRAISE,
      activeSpecializationCount: 1,
    });

    const brokenTransaction = transactionHarness();
    brokenTransaction.praise.count.mockResolvedValueOnce(1);
    brokenTransaction.choir.count.mockResolvedValueOnce(1);
    await expect(
      new TeamOrganizationService(
        prismaWithTransaction(brokenTransaction),
      ).verifyActiveTeam(21n),
    ).rejects.toBeInstanceOf(TeamOrganizationInvariantError);
  });

  it('활성 Team이 없으면 무결성 검사도 not found로 실패한다', async () => {
    const transaction = transactionHarness();
    transaction.team.findFirst.mockResolvedValueOnce(null);
    const service = new TeamOrganizationService(prismaWithTransaction(transaction));

    await expect(service.verifyActiveTeam(21n)).rejects.toBeInstanceOf(
      TeamOrganizationNotFoundError,
    );
  });

  it('P2002는 conflict로 바꾸고 다른 DB 오류는 숨기지 않는다', async () => {
    const conflictPrisma = {
      $transaction: jest.fn().mockRejectedValue({ code: 'P2002' }),
    } as unknown as PrismaService;
    await expect(
      new TeamOrganizationService(conflictPrisma).create({
        actorUserId: 11n,
        type: TeamType.CHOIR,
        name: '성가대',
      }),
    ).rejects.toBeInstanceOf(TeamOrganizationConflictError);

    const error = new Error('DB_UNAVAILABLE');
    const errorPrisma = {
      $transaction: jest.fn().mockRejectedValue(error),
    } as unknown as PrismaService;
    await expect(
      new TeamOrganizationService(errorPrisma).create({
        actorUserId: 11n,
        type: TeamType.CHOIR,
        name: '성가대',
      }),
    ).rejects.toBe(error);
  });
});
