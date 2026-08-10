import { BadRequestException, type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionScopeType } from '@prisma/client';
import { type Request } from 'express';

import { attachAuthPrincipal } from './auth-principal';
import { OrganizationScopeGuard } from './organization-scope.guard';
import { PermissionGrantGuard } from './permission-grant.guard';
import { PermissionGrantService } from './permission-grant.service';
import { globalPermissionScope, scopedPermissionScope } from './permission.types';

function contextWith(params: Record<string, string> = {}) {
  const request = { params, headers: {} } as unknown as Request;
  attachAuthPrincipal(request, { userId: 1n, sessionId: 2n });
  const handler = () => undefined;
  class Controller {}
  const context = {
    getHandler: () => handler,
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('Permission scope Guards', () => {
  it('GLOBAL permission metadata를 활성 grant 요구로 연결한다', async () => {
    const requirement = { kind: 'GLOBAL', permissionCode: 'MEDIA_PUBLISH' } as const;
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(requirement) } as unknown as Reflector;
    const service = { requireGrant: jest.fn().mockResolvedValue(undefined) } as unknown as PermissionGrantService;
    const guard = new PermissionGrantGuard(reflector, service);
    const { context } = contextWith();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(service.requireGrant).toHaveBeenCalledWith(1n, 'MEDIA_PUBLISH', globalPermissionScope());
  });

  it('route scope ID를 BigInt로 변환해 exact scope 요구로 연결한다', async () => {
    const requirement = {
      kind: 'ROUTE_SCOPE',
      permissionCode: 'MEDIA_UPLOAD',
      scopeType: PermissionScopeType.WORSHIP,
      routeParam: 'worshipTeamId',
    } as const;
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(requirement) } as unknown as Reflector;
    const service = { requireGrant: jest.fn().mockResolvedValue(undefined) } as unknown as PermissionGrantService;
    const guard = new PermissionGrantGuard(reflector, service);
    const { context } = contextWith({ worshipTeamId: '9007199254740993' });

    await guard.canActivate(context);
    expect(service.requireGrant).toHaveBeenCalledWith(
      1n,
      'MEDIA_UPLOAD',
      scopedPermissionScope(PermissionScopeType.WORSHIP, 9007199254740993n),
    );
  });

  it.each(['', '0', '-1', '1.5', '1e3', '9223372036854775808'])('잘못된 route ID %p를 DB 조회 전에 거부한다', async (id) => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue({
        kind: 'ROUTE_SCOPE',
        permissionCode: 'MEDIA_VIEW',
        scopeType: PermissionScopeType.RESOURCE,
        routeParam: 'resourceId',
      }),
    } as unknown as Reflector;
    const service = { requireGrant: jest.fn() } as unknown as PermissionGrantService;
    const { context } = contextWith({ resourceId: id });

    await expect(new PermissionGrantGuard(reflector, service).canActivate(context)).rejects.toThrow(
      BadRequestException,
    );
    expect(service.requireGrant).not.toHaveBeenCalled();
  });

  it('permission 조회 DB 오류를 숨기지 않는다', async () => {
    const error = new Error('DB_UNAVAILABLE');
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue({
        kind: 'GLOBAL',
        permissionCode: 'CHURCH_MANAGE',
      }),
    } as unknown as Reflector;
    const service = {
      requireGrant: jest.fn().mockRejectedValue(error),
    } as unknown as PermissionGrantService;

    await expect(
      new PermissionGrantGuard(reflector, service).canActivate(contextWith().context),
    ).rejects.toBe(error);
  });

  it('permission metadata 누락은 승인하지 않는다', async () => {
    const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
    const service = { requireGrant: jest.fn() } as unknown as PermissionGrantService;

    await expect(
      new PermissionGrantGuard(reflector, service).canActivate(contextWith().context),
    ).rejects.toThrow('PERMISSION_REQUIREMENT_MISSING');
  });

  it('조직 생성은 ORG_MANAGE GLOBAL 조회로 연결한다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue({ kind: 'CREATE' }),
    } as unknown as Reflector;
    const service = {
      hasOrganizationCreationGrant: jest.fn().mockResolvedValue(true),
    } as unknown as PermissionGrantService;

    await expect(
      new OrganizationScopeGuard(reflector, service).canActivate(contextWith().context),
    ).resolves.toBe(true);
    expect(service.hasOrganizationCreationGrant).toHaveBeenCalledWith(1n);
  });

  it('조직 관리는 route type·ID 조회로 연결하고 권한 없음을 Forbidden 처리한다', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue({
        kind: 'MANAGE',
        scopeType: PermissionScopeType.WORSHIP,
        routeParam: 'worshipTeamId',
      }),
    } as unknown as Reflector;
    const service = {
      hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
    } as unknown as PermissionGrantService;

    await expect(
      new OrganizationScopeGuard(reflector, service).canActivate(
        contextWith({ worshipTeamId: '7' }).context,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(service.hasOrganizationManagementGrant).toHaveBeenCalledWith(
      1n,
      PermissionScopeType.WORSHIP,
      7n,
    );
  });

  it('조직 metadata 누락은 승인하지 않는다', async () => {
    const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
    const service = {} as PermissionGrantService;

    await expect(
      new OrganizationScopeGuard(reflector, service).canActivate(contextWith().context),
    ).rejects.toThrow('ORGANIZATION_REQUIREMENT_MISSING');
  });
});
