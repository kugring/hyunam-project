import { Prisma, SessionRoleCategory, TeamType } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import {
  SessionRoleConflictError,
  SessionRoleForbiddenError,
  SessionRoleInputError,
  SessionRoleNotFoundError,
} from './session-role.errors';
import { SessionRoleService } from './session-role.service';

function transactionHarness() {
  return {
    worshipTeam: {
      findFirst: jest.fn().mockResolvedValue({ id: 31n }),
    },
    sessionRole: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 41n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function prismaWith(
  transaction: ReturnType<typeof transactionHarness>,
  leader: { id: bigint } | null = { id: 1n },
) {
  return {
    worshipTeamMember: { findFirst: jest.fn().mockResolvedValue(leader) },
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(transaction)),
  } as unknown as PrismaService;
}

const grantService = {
  hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
} as unknown as PermissionGrantService;

describe('SessionRoleService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('역할을 끝 순서로 붙이고 Serializable transaction에서 만든다', async () => {
    const transaction = transactionHarness();
    // 이름 중복 조회 -> null, 마지막 sort_order 조회 -> 3
    transaction.sessionRole.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ sort_order: 3 });
    const prisma = prismaWith(transaction);

    await expect(
      new SessionRoleService(prisma, grantService).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        name: '  메인 건반  ',
        category: SessionRoleCategory.INSTRUMENT,
      }),
    ).resolves.toEqual({ sessionRoleId: 41n });

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(transaction.sessionRole.create).toHaveBeenCalledWith({
      data: {
        worship_team_id: 31n,
        name: '메인 건반',
        category: SessionRoleCategory.INSTRUMENT,
        sort_order: 4,
      },
      select: { id: true },
    });
  });

  it('첫 역할은 sort_order 1이다', async () => {
    const transaction = transactionHarness();
    transaction.sessionRole.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

    await new SessionRoleService(prismaWith(transaction), grantService).create({
      actorUserId: 11n,
      worshipTeamId: 31n,
      name: '드럼',
      category: SessionRoleCategory.INSTRUMENT,
    });

    expect(transaction.sessionRole.create.mock.calls[0][0].data.sort_order).toBe(1);
  });

  it('인도자도 ORG_MANAGE도 아니면 거부한다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWith(transaction, null);

    await expect(
      new SessionRoleService(prisma, grantService).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        name: '드럼',
        category: SessionRoleCategory.INSTRUMENT,
      }),
    ).rejects.toBeInstanceOf(SessionRoleForbiddenError);
    expect(transaction.sessionRole.create).not.toHaveBeenCalled();
  });

  it('인도자가 아니어도 해당 팀 ORG_MANAGE면 통과한다', async () => {
    const transaction = transactionHarness();
    transaction.sessionRole.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    const granting = {
      hasOrganizationManagementGrant: jest.fn().mockResolvedValue(true),
    } as unknown as PermissionGrantService;

    await expect(
      new SessionRoleService(prismaWith(transaction, null), granting).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        name: '드럼',
        category: SessionRoleCategory.INSTRUMENT,
      }),
    ).resolves.toEqual({ sessionRoleId: 41n });
  });

  it('같은 팀에 같은 이름이 활성으로 있으면 충돌이다', async () => {
    const transaction = transactionHarness();
    transaction.sessionRole.findFirst.mockResolvedValueOnce({ id: 99n });

    await expect(
      new SessionRoleService(prismaWith(transaction), grantService).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        name: '드럼',
        category: SessionRoleCategory.INSTRUMENT,
      }),
    ).rejects.toBeInstanceOf(SessionRoleConflictError);
    expect(transaction.sessionRole.create).not.toHaveBeenCalled();
  });

  it('WORSHIP 유형이 아닌 Team의 조직은 찾지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.worshipTeam.findFirst.mockResolvedValueOnce(null);

    await expect(
      new SessionRoleService(prismaWith(transaction), grantService).create({
        actorUserId: 11n,
        worshipTeamId: 31n,
        name: '드럼',
        category: SessionRoleCategory.INSTRUMENT,
      }),
    ).rejects.toBeInstanceOf(SessionRoleNotFoundError);
    expect(transaction.worshipTeam.findFirst.mock.calls[0][0].where.team).toEqual({
      deleted_at: null,
      team_type: TeamType.WORSHIP,
    });
  });

  it('빈 이름과 지원하지 않는 분류를 거부한다', async () => {
    const service = new SessionRoleService(prismaWith(transactionHarness()), grantService);
    const base = { actorUserId: 11n, worshipTeamId: 31n };

    await expect(
      service.create({ ...base, name: '   ', category: SessionRoleCategory.VOCAL }),
    ).rejects.toBeInstanceOf(SessionRoleInputError);
    await expect(
      service.create({ ...base, name: '드럼', category: 'BRASS' as SessionRoleCategory }),
    ).rejects.toBeInstanceOf(SessionRoleInputError);
  });

  it('수정할 필드가 없으면 거부한다', async () => {
    await expect(
      new SessionRoleService(prismaWith(transactionHarness()), grantService).update({
        actorUserId: 11n,
        worshipTeamId: 31n,
        sessionRoleId: 41n,
      }),
    ).rejects.toBeInstanceOf(SessionRoleInputError);
  });

  it('삭제는 행을 지우지 않고 deleted_at을 설정한다', async () => {
    const transaction = transactionHarness();
    transaction.sessionRole.findFirst.mockResolvedValueOnce({ id: 41n });

    await new SessionRoleService(prismaWith(transaction), grantService).remove({
      actorUserId: 11n,
      worshipTeamId: 31n,
      sessionRoleId: 41n,
    });

    const call = transaction.sessionRole.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: 41n, deleted_at: null });
    expect(call.data.deleted_at).toBeInstanceOf(Date);
  });

  it('복원은 그 사이 같은 이름이 생겼으면 거부한다', async () => {
    const transaction = transactionHarness();
    // 복원 대상 조회 -> 있음, 이름 중복 조회 -> 있음
    transaction.sessionRole.findFirst
      .mockResolvedValueOnce({ name: '드럼' })
      .mockResolvedValueOnce({ id: 99n });

    await expect(
      new SessionRoleService(prismaWith(transaction), grantService).restore({
        actorUserId: 11n,
        worshipTeamId: 31n,
        sessionRoleId: 41n,
      }),
    ).rejects.toBeInstanceOf(SessionRoleConflictError);
    expect(transaction.sessionRole.updateMany).not.toHaveBeenCalled();
  });
});
