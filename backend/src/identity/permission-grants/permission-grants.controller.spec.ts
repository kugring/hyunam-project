import { BadRequestException } from '@nestjs/common';
import { PermissionScopeType } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import type { PermissionGrantLifecycleService } from './permission-grant-lifecycle.service';
import type { PermissionGrantQueryService } from './permission-grant-query.service';
import { PermissionGrantsController } from './permission-grants.controller';

describe('PermissionGrantsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<PermissionGrantQueryService>;
    lifecycle?: Partial<PermissionGrantLifecycleService>;
  } = {}) {
    return new PermissionGrantsController(
      {
        listGrants: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        ...overrides.query,
      } as PermissionGrantQueryService,
      {
        grantManual: jest.fn().mockResolvedValue({
          id: 5n,
          granteeUserId: 41n,
          permissionCode: 'ORG_MANAGE',
          scopeType: PermissionScopeType.WORSHIP,
          scopeId: 10n,
          canDelegate: false,
          grantedByUserId: 11n,
        }),
        revokeManual: jest.fn().mockResolvedValue(undefined),
        ...overrides.lifecycle,
      } as PermissionGrantLifecycleService,
    );
  }

  it('create는 조직 scope를 lifecycle에 넘긴다', async () => {
    const grantManual = jest.fn().mockResolvedValue({
      id: 5n,
      granteeUserId: 41n,
      permissionCode: 'ORG_MANAGE',
      scopeType: PermissionScopeType.WORSHIP,
      scopeId: 10n,
      canDelegate: false,
      grantedByUserId: 11n,
    });
    await controller({ lifecycle: { grantManual } }).create(principal, {
      grantee_user_id: '41',
      permission_code: 'ORG_MANAGE',
      scope_type: 'WORSHIP',
      scope_id: '10',
    });
    expect(grantManual).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 11n,
        granteeUserId: 41n,
        scope: { type: PermissionScopeType.WORSHIP, id: 10n },
      }),
    );
  });

  it('GLOBAL에 scope_id가 있으면 400이다', async () => {
    await expect(
      controller().create(principal, {
        grantee_user_id: '41',
        permission_code: 'ORG_MANAGE',
        scope_type: 'GLOBAL',
        scope_id: '10',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('revoke는 id를 넘긴다', async () => {
    const revokeManual = jest.fn().mockResolvedValue(undefined);
    await expect(
      controller({ lifecycle: { revokeManual } }).revoke(principal, { id: '7' }),
    ).resolves.toEqual({ revoked: true });
    expect(revokeManual).toHaveBeenCalledWith({ actorUserId: 11n, permissionGrantId: 7n });
  });
});
