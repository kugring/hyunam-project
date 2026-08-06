import {
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FileAccessScope } from '@prisma/client';
import { type Request } from 'express';

import type { PrismaService } from '@/common/database';
import { attachAuthPrincipal, type PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { FileAccessGuard } from './file-access.guard';

function contextWith(params: Record<string, string>, principal = true) {
  const request = { headers: {}, params } as unknown as Request;
  if (principal) attachAuthPrincipal(request, { userId: 41n, sessionId: 7n });
  const handler = (): void => undefined;
  class Controller {}
  return {
    context: {
      getHandler: () => handler,
      getClass: () => Controller,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext,
  };
}

describe('FileAccessGuard', () => {
  it('접근 가능하면 통과한다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('id'),
    } as unknown as Reflector;
    const prisma = {
      fileObject: {
        findFirst: jest.fn().mockResolvedValue({
          id: 9n,
          access_scope: FileAccessScope.PUBLIC,
          minimum_authority_level: null,
          uploaded_by_user_id: 1n,
        }),
      },
    } as unknown as PrismaService;
    const { context } = contextWith({ id: '9' });

    await expect(
      new FileAccessGuard(
        reflector,
        prisma,
        {} as PermissionGrantService,
        {} as PositionLevelService,
      ).canActivate(context),
    ).resolves.toBe(true);
  });

  it('접근 불가면 403이다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('id'),
    } as unknown as Reflector;
    const prisma = {
      fileObject: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const { context } = contextWith({ id: '9' });

    await expect(
      new FileAccessGuard(
        reflector,
        prisma,
        {} as PermissionGrantService,
        {} as PositionLevelService,
      ).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('metadata가 없으면 실패한다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const { context } = contextWith({ id: '9' });

    await expect(
      new FileAccessGuard(
        reflector,
        {} as PrismaService,
        {} as PermissionGrantService,
        {} as PositionLevelService,
      ).canActivate(context),
    ).rejects.toThrow('FILE_ACCESS_ROUTE_PARAM_MISSING');
  });

  it('JWT principal이 없으면 401이다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('id'),
    } as unknown as Reflector;
    const { context } = contextWith({ id: '9' }, false);

    await expect(
      new FileAccessGuard(
        reflector,
        {} as PrismaService,
        {} as PermissionGrantService,
        {} as PositionLevelService,
      ).canActivate(context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
