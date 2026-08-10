import { ForbiddenException } from '@nestjs/common';
import { PermissionScopeType } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { PermissionGrantService } from './permission-grant.service';
import { globalPermissionScope, scopedPermissionScope } from './permission.types';

function createHarness(result: { id: bigint } | null = { id: 7n }) {
  const userPermissionGrant = { findFirst: jest.fn().mockResolvedValue(result) };
  const prisma = { userPermissionGrant } as unknown as PrismaService;
  const service = new PermissionGrantService(prisma);

  return { service, userPermissionGrant };
}

describe('PermissionGrantService', () => {
  it('GLOBAL 요구는 같은 permission의 활성 GLOBAL grant만 조회한다', async () => {
    const { service, userPermissionGrant } = createHarness();

    await expect(service.hasGrant(1n, 'MEDIA_PUBLISH', globalPermissionScope())).resolves.toBe(true);
    expect(userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: 1n,
        permission_code: 'MEDIA_PUBLISH',
        deleted_at: null,
        grantee: { deleted_at: null },
        scope_type: PermissionScopeType.GLOBAL,
        scope_id: null,
      },
      select: { id: true },
    });
  });

  it('세부 scope 요구는 GLOBAL 또는 같은 type·ID grant만 포함한다', async () => {
    const { service, userPermissionGrant } = createHarness();

    await expect(
      service.hasGrant(
        1n,
        'MEDIA_UPLOAD',
        scopedPermissionScope(PermissionScopeType.WORSHIP, 11n),
      ),
    ).resolves.toBe(true);
    expect(userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: 1n,
        permission_code: 'MEDIA_UPLOAD',
        deleted_at: null,
        grantee: { deleted_at: null },
        OR: [
          { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
          { scope_type: PermissionScopeType.WORSHIP, scope_id: 11n },
        ],
      },
      select: { id: true },
    });
  });

  it('delegable 조회만 can_delegate=true를 요구한다', async () => {
    const { service, userPermissionGrant } = createHarness();

    await service.hasDelegableGrant(
      1n,
      'MEDIA_VIEW',
      scopedPermissionScope(PermissionScopeType.TEAM, 5n),
    );

    expect(userPermissionGrant.findFirst.mock.calls[0][0].where.can_delegate).toBe(true);
  });

  it('grant가 없으면 false를 반환하고 require는 Forbidden으로 fail-closed한다', async () => {
    const { service } = createHarness(null);
    const scope = scopedPermissionScope(PermissionScopeType.RESOURCE, 99n);

    await expect(service.hasGrant(1n, 'MEDIA_VIEW', scope)).resolves.toBe(false);
    await expect(service.requireGrant(1n, 'MEDIA_VIEW', scope)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('조직 생성은 ORG_MANAGE GLOBAL만 요구한다', async () => {
    const { service, userPermissionGrant } = createHarness();

    await service.hasOrganizationCreationGrant(1n);

    expect(userPermissionGrant.findFirst.mock.calls[0][0].where).toMatchObject({
      permission_code: 'ORG_MANAGE',
      scope_type: PermissionScopeType.GLOBAL,
      scope_id: null,
    });
  });

  it.each([
    PermissionScopeType.WORSHIP,
    PermissionScopeType.WORSHIP,
    PermissionScopeType.DEPARTMENT,
    PermissionScopeType.OTHER,
  ])('%s 조직 관리는 ORG_MANAGE의 GLOBAL 또는 해당 조직 ID를 조회한다', async (scopeType) => {
    const { service, userPermissionGrant } = createHarness();

    await service.hasOrganizationManagementGrant(1n, scopeType, 22n);

    expect(userPermissionGrant.findFirst.mock.calls[0][0].where).toMatchObject({
      permission_code: 'ORG_MANAGE',
      OR: [
        { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
        { scope_type: scopeType, scope_id: 22n },
      ],
    });
  });

  it.each([0n, -1n])('잘못된 scope ID %s를 DB 조회 전에 거부한다', (scopeId) => {
    expect(() => scopedPermissionScope(PermissionScopeType.WORSHIP, scopeId)).toThrow(
      'scope ID는 양수',
    );
  });

  it('helper를 우회한 잘못된 runtime scope도 DB 조회 전에 거부한다', async () => {
    const { service, userPermissionGrant } = createHarness();
    const invalidScope = { type: PermissionScopeType.WORSHIP, id: 0n } as const;

    await expect(service.hasGrant(1n, 'MEDIA_VIEW', invalidScope)).rejects.toThrow(
      'scope ID는 양수',
    );
    expect(userPermissionGrant.findFirst).not.toHaveBeenCalled();
  });
  it('DB 오류는 권한 없음으로 바꾸지 않는다', async () => {
    const { service, userPermissionGrant } = createHarness();
    userPermissionGrant.findFirst.mockRejectedValueOnce(new Error('database unavailable'));

    await expect(service.hasGrant(1n, 'MEDIA_VIEW', globalPermissionScope())).rejects.toThrow(
      'database unavailable',
    );
  });
});
