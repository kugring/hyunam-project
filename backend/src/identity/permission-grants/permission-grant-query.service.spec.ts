import type { PrismaService } from '@/common/database';
import { encodeCursor } from '@/common/http';
import type { PositionLevelService } from '@/identity/positions/position-level.service';

import { PermissionGrantQueryService } from './permission-grant-query.service';

describe('PermissionGrantQueryService', () => {
  const positionLevelService = {
    requireLevel: jest.fn().mockResolvedValue({ authorityLevel: 80 }),
  } as unknown as PositionLevelService;

  it('레벨 80을 요구하고 cursor 페이지를 만든다', async () => {
    const rows = [
      {
        id: 3n,
        grantee_user_id: 41n,
        permission_code: 'ORG_MANAGE',
        scope_type: 'WORSHIP',
        scope_id: 10n,
        can_delegate: false,
        grant_source: 'MANUAL',
        granted_by_user_id: 1n,
        reason: null,
      },
      {
        id: 2n,
        grantee_user_id: 41n,
        permission_code: 'ORG_MANAGE',
        scope_type: 'WORSHIP',
        scope_id: 10n,
        can_delegate: false,
        grant_source: 'MANUAL',
        granted_by_user_id: 1n,
        reason: null,
      },
      {
        id: 1n,
        grantee_user_id: 41n,
        permission_code: 'ORG_MANAGE',
        scope_type: 'WORSHIP',
        scope_id: 10n,
        can_delegate: false,
        grant_source: 'MANUAL',
        granted_by_user_id: 1n,
        reason: null,
      },
    ];
    const prisma = {
      userPermissionGrant: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    const service = new PermissionGrantQueryService(
      prisma as unknown as PrismaService,
      positionLevelService,
    );

    const page = await service.listGrants({ actorUserId: 11n, limit: 2 });
    expect(positionLevelService.requireLevel).toHaveBeenCalledWith(11n, 80);
    expect(page.items).toHaveLength(2);
    expect(page.page_info.next_cursor).toBe(encodeCursor(['2']));
    expect(page.items[0]?.scope_id).toBe('10');
  });
});
