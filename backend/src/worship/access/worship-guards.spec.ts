import {
  BadRequestException,
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionScopeType } from '@prisma/client';
import { type Request } from 'express';

import type { PrismaService } from '@/common/database';
import { attachAuthPrincipal, type PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { ChoirAccessGuard } from './choir-access.guard';
import { PracticeRoomGuard } from './practice-room.guard';
import { PraiseAccessGuard } from './praise-access.guard';
import type { PracticeRoomAccessRequirement } from './worship-access.metadata';

function contextWith(options: {
  params?: Record<string, string>;
  body?: unknown;
  principal?: boolean;
}) {
  const request = {
    headers: {},
    params: options.params ?? {},
    body: options.body,
  } as unknown as Request;
  if (options.principal !== false) {
    attachAuthPrincipal(request, { userId: 41n, sessionId: 7n });
  }
  const handler = (): void => undefined;
  class Controller {}
  const context = {
    getHandler: () => handler,
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('PraiseAccessGuard', () => {
  it('구성원이면 통과한다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('id'),
    } as unknown as Reflector;
    const prisma = {
      praise: { findFirst: jest.fn().mockResolvedValue({ id: 3n }) },
      praiseMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    } as unknown as PrismaService;
    const permissionGrantService = { hasGrant: jest.fn() } as unknown as PermissionGrantService;
    const positionLevelService = {
      currentPosition: jest.fn(),
    } as unknown as PositionLevelService;
    const { context } = contextWith({ params: { id: '3' } });

    await expect(
      new PraiseAccessGuard(
        reflector,
        prisma,
        permissionGrantService,
        positionLevelService,
      ).canActivate(context),
    ).resolves.toBe(true);
  });

  it('권한이 없으면 403이다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('id'),
    } as unknown as Reflector;
    const prisma = {
      praise: { findFirst: jest.fn().mockResolvedValue({ id: 3n }) },
      praiseMember: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const permissionGrantService = {
      hasGrant: jest.fn().mockResolvedValue(false),
    } as unknown as PermissionGrantService;
    const positionLevelService = {
      currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 70 }),
    } as unknown as PositionLevelService;
    const { context } = contextWith({ params: { id: '3' } });

    await expect(
      new PraiseAccessGuard(
        reflector,
        prisma,
        permissionGrantService,
        positionLevelService,
      ).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('metadata가 없으면 실패한다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const { context } = contextWith({ params: { id: '3' } });

    await expect(
      new PraiseAccessGuard(
        reflector,
        {} as PrismaService,
        {} as PermissionGrantService,
        {} as PositionLevelService,
      ).canActivate(context),
    ).rejects.toThrow('PRAISE_ACCESS_ROUTE_PARAM_MISSING');
  });

  it('JWT principal이 없으면 401이다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('id'),
    } as unknown as Reflector;
    const { context } = contextWith({ params: { id: '3' }, principal: false });

    await expect(
      new PraiseAccessGuard(
        reflector,
        {} as PrismaService,
        {} as PermissionGrantService,
        {} as PositionLevelService,
      ).canActivate(context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('ChoirAccessGuard', () => {
  it('레벨 90이면 통과한다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('id'),
    } as unknown as Reflector;
    const prisma = {
      choir: { findFirst: jest.fn().mockResolvedValue({ id: 5n }) },
      choirMember: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const permissionGrantService = {
      hasGrant: jest.fn().mockResolvedValue(false),
    } as unknown as PermissionGrantService;
    const positionLevelService = {
      currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 90 }),
    } as unknown as PositionLevelService;
    const { context } = contextWith({ params: { id: '5' } });

    await expect(
      new ChoirAccessGuard(
        reflector,
        prisma,
        permissionGrantService,
        positionLevelService,
      ).canActivate(context),
    ).resolves.toBe(true);
  });
});

describe('PracticeRoomGuard', () => {
  function reflectorWith(requirement: PracticeRoomAccessRequirement | undefined) {
    return {
      getAllAndOverride: jest.fn().mockReturnValue(requirement),
    } as unknown as Reflector;
  }

  it('room 모드에서 소유 조직 구성원이면 통과한다', async () => {
    const prisma = {
      practiceRoom: {
        findFirst: jest.fn().mockResolvedValue({
          praiseSetlist: { praise: { id: 3n } },
          choirSetlist: null,
        }),
      },
      praise: { findFirst: jest.fn().mockResolvedValue({ id: 3n }) },
      praiseMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    } as unknown as PrismaService;
    const { context } = contextWith({ params: { id: '11' } });

    await expect(
      new PracticeRoomGuard(
        reflectorWith({ mode: 'room', routeParam: 'id' }),
        prisma,
        { hasGrant: jest.fn() } as unknown as PermissionGrantService,
        { currentPosition: jest.fn() } as unknown as PositionLevelService,
      ).canActivate(context),
    ).resolves.toBe(true);
  });

  it('create 모드에서 ORG_MANAGE면 통과한다', async () => {
    const prisma = {
      praiseSetlist: {
        findFirst: jest.fn().mockResolvedValue({ praise_id: 3n }),
      },
    } as unknown as PrismaService;
    const permissionGrantService = {
      hasOrganizationManagementGrant: jest.fn().mockResolvedValue(true),
    } as unknown as PermissionGrantService;
    const { context } = contextWith({
      body: { praise_setlist_id: '9', choir_setlist_id: null },
    });

    await expect(
      new PracticeRoomGuard(
        reflectorWith({ mode: 'create', routeParam: 'id' }),
        prisma,
        permissionGrantService,
        { currentPosition: jest.fn() } as unknown as PositionLevelService,
      ).canActivate(context),
    ).resolves.toBe(true);
    expect(permissionGrantService.hasOrganizationManagementGrant).toHaveBeenCalledWith(
      41n,
      PermissionScopeType.PRAISE,
      3n,
    );
  });

  it('create 본문에 콘티가 둘 다 있으면 400이다', async () => {
    const { context } = contextWith({
      body: { praise_setlist_id: '9', choir_setlist_id: '8' },
    });

    await expect(
      new PracticeRoomGuard(
        reflectorWith({ mode: 'create', routeParam: 'id' }),
        {} as PrismaService,
        {} as PermissionGrantService,
        {} as PositionLevelService,
      ).canActivate(context),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('itemVersion 모드에서 방을 유도해 참가를 판정한다', async () => {
    const prisma = {
      practiceItemVersion: {
        findFirst: jest.fn().mockResolvedValue({
          practiceRoomItem: { deleted_at: null, practice_room_id: 11n },
        }),
      },
      practiceRoom: {
        findFirst: jest.fn().mockResolvedValue({
          praiseSetlist: null,
          choirSetlist: { choir: { id: 5n } },
        }),
      },
      choir: { findFirst: jest.fn().mockResolvedValue({ id: 5n }) },
      choirMember: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const permissionGrantService = {
      hasGrant: jest.fn().mockResolvedValue(false),
    } as unknown as PermissionGrantService;
    const positionLevelService = {
      currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 100 }),
    } as unknown as PositionLevelService;
    const { context } = contextWith({ params: { id: '77' } });

    await expect(
      new PracticeRoomGuard(
        reflectorWith({ mode: 'itemVersion', routeParam: 'id' }),
        prisma,
        permissionGrantService,
        positionLevelService,
      ).canActivate(context),
    ).resolves.toBe(true);
  });

  it('참가 권한이 없으면 403이다', async () => {
    const prisma = {
      practiceRoom: {
        findFirst: jest.fn().mockResolvedValue({
          praiseSetlist: { praise: { id: 3n } },
          choirSetlist: null,
        }),
      },
      praise: { findFirst: jest.fn().mockResolvedValue({ id: 3n }) },
      praiseMember: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const { context } = contextWith({ params: { id: '11' } });

    await expect(
      new PracticeRoomGuard(
        reflectorWith({ mode: 'room', routeParam: 'id' }),
        prisma,
        { hasGrant: jest.fn().mockResolvedValue(false) } as unknown as PermissionGrantService,
        {
          currentPosition: jest.fn().mockResolvedValue({ authorityLevel: 50 }),
        } as unknown as PositionLevelService,
      ).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
