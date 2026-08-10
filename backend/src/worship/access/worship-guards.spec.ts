import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import type { PrismaService } from '@/common/database';
import { attachAuthPrincipal, type PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { PracticeRoomGuard } from './practice-room.guard';
import { WorshipLeaderGuard } from './worship-leader.guard';
import { WorshipTeamAccessGuard } from './worship-team-access.guard';

function contextWith(params: Record<string, string>, body: Record<string, unknown> = {}) {
  const request = { params, body } as unknown as Request;
  // principal은 모듈 전용 Symbol에 담기므로 공개 함수로 붙인다.
  attachAuthPrincipal(request, { userId: 11n, sessionId: 1n });
  return {
    request,
    context: {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext,
  };
}

function reflectorReturning(value: unknown): Reflector {
  return { getAllAndOverride: jest.fn().mockReturnValue(value) } as unknown as Reflector;
}

const grants = {
  hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
  hasGrant: jest.fn().mockResolvedValue(false),
} as unknown as PermissionGrantService;

describe('WorshipTeamAccessGuard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('metadata가 없으면 조용히 통과시키지 않는다', async () => {
    const guard = new WorshipTeamAccessGuard(
      reflectorReturning(undefined),
      {} as PrismaService,
      grants,
      {} as PositionLevelService,
    );
    await expect(guard.canActivate(contextWith({ id: '31' }).context)).rejects.toThrow(
      'WORSHIP_TEAM_ACCESS_ROUTE_PARAM_MISSING',
    );
  });

  it('형식이 어긋난 route ID는 403이 아니라 400이다', async () => {
    const guard = new WorshipTeamAccessGuard(
      reflectorReturning('id'),
      {} as PrismaService,
      grants,
      {} as PositionLevelService,
    );
    await expect(guard.canActivate(contextWith({ id: 'abc' }).context)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('WorshipLeaderGuard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('subject=setList면 콘티에서 팀을 타고 올라간다', async () => {
    const prisma = {
      setList: { findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }) },
      worshipTeamMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    } as unknown as PrismaService;
    const guard = new WorshipLeaderGuard(
      reflectorReturning({ subject: 'setList', routeParam: 'setlistId' }),
      prisma,
      grants,
    );

    await expect(
      guard.canActivate(contextWith({ setlistId: '71' }).context),
    ).resolves.toBe(true);
    expect(prisma.setList.findFirst).toHaveBeenCalledWith({
      where: { id: 71n, deleted_at: null },
      select: { worship_team_id: true },
    });
  });

  it('부모를 못 찾으면 403이 아니라 404다', async () => {
    const prisma = {
      lineup: { findFirst: jest.fn().mockResolvedValue(null) },
      worshipTeamMember: { findFirst: jest.fn() },
    } as unknown as PrismaService;
    const guard = new WorshipLeaderGuard(
      reflectorReturning({ subject: 'lineup', routeParam: 'id' }),
      prisma,
      grants,
    );

    await expect(guard.canActivate(contextWith({ id: '101' }).context)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('인도자가 아니면 Forbidden이다 — 직책 레벨은 보지 않는다', async () => {
    const prisma = {
      praise: { findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }) },
      worshipTeamMember: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const guard = new WorshipLeaderGuard(
      reflectorReturning({ subject: 'praise', routeParam: 'id' }),
      prisma,
      grants,
    );

    await expect(guard.canActivate(contextWith({ id: '51' }).context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('PracticeRoomGuard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('create는 본문 set_list_id로 팀을 유도하고 인도자만 통과시킨다', async () => {
    const prisma = {
      setList: { findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }) },
      worshipTeamMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    } as unknown as PrismaService;
    const guard = new PracticeRoomGuard(
      reflectorReturning({ mode: 'create', routeParam: 'id' }),
      prisma,
      grants,
      {} as PositionLevelService,
    );

    await expect(
      guard.canActivate(contextWith({}, { set_list_id: '71' }).context),
    ).resolves.toBe(true);
  });

  it('create에서 인도자가 아니면 거부한다', async () => {
    const prisma = {
      setList: { findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }) },
      worshipTeamMember: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const guard = new PracticeRoomGuard(
      reflectorReturning({ mode: 'create', routeParam: 'id' }),
      prisma,
      grants,
      {} as PositionLevelService,
    );

    await expect(
      guard.canActivate(contextWith({}, { set_list_id: '71' }).context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('room은 인도자가 아니어도 구성원이면 참가한다 — 연습은 팀 전체가 한다', async () => {
    const prisma = {
      practiceRoom: {
        findFirst: jest.fn().mockResolvedValue({ setList: { worship_team_id: 31n } }),
      },
      worshipTeam: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
      worshipTeamMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    } as unknown as PrismaService;
    const guard = new PracticeRoomGuard(
      reflectorReturning({ mode: 'room', routeParam: 'id' }),
      prisma,
      grants,
      { currentPosition: jest.fn().mockResolvedValue(null) } as unknown as PositionLevelService,
    );

    await expect(guard.canActivate(contextWith({ id: '301' }).context)).resolves.toBe(true);
  });

  it('본문 set_list_id 형식이 어긋나면 400이다', async () => {
    const guard = new PracticeRoomGuard(
      reflectorReturning({ mode: 'create', routeParam: 'id' }),
      {} as PrismaService,
      grants,
      {} as PositionLevelService,
    );

    await expect(
      guard.canActivate(contextWith({}, { set_list_id: 71 }).context),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
