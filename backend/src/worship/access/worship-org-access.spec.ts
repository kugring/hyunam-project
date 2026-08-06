import { PermissionScopeType } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { canAccessWorshipOrganization } from './worship-org-access';

describe('canAccessWorshipOrganization', () => {
  function setup(options: {
    organization?: { id: bigint } | null;
    membership?: { id: bigint } | null;
    mediaView?: boolean;
    orgManage?: boolean;
    authorityLevel?: number | null;
  }) {
    const praiseFindFirst = jest.fn().mockResolvedValue(options.organization ?? { id: 3n });
    const praiseMemberFindFirst = jest.fn().mockResolvedValue(options.membership ?? null);
    const prisma = {
      praise: { findFirst: praiseFindFirst },
      choir: { findFirst: praiseFindFirst },
      praiseMember: { findFirst: praiseMemberFindFirst },
      choirMember: { findFirst: praiseMemberFindFirst },
    } as unknown as PrismaService;

    const hasGrant = jest.fn(async (_userId: bigint, code: string) => {
      if (code === 'MEDIA_VIEW') return options.mediaView === true;
      if (code === 'ORG_MANAGE') return options.orgManage === true;
      return false;
    });
    const permissionGrantService = { hasGrant } as unknown as PermissionGrantService;
    const positionLevelService = {
      currentPosition: jest.fn().mockResolvedValue(
        options.authorityLevel === null || options.authorityLevel === undefined
          ? null
          : { authorityLevel: options.authorityLevel },
      ),
    } as unknown as PositionLevelService;

    return { prisma, permissionGrantService, positionLevelService, hasGrant, praiseFindFirst };
  }

  it('활성 구성원이면 true', async () => {
    const ctx = setup({ membership: { id: 1n } });
    await expect(
      canAccessWorshipOrganization({
        ...ctx,
        userId: 9n,
        kind: 'praise',
        organizationId: 3n,
      }),
    ).resolves.toBe(true);
    expect(ctx.hasGrant).not.toHaveBeenCalled();
  });

  it('MEDIA_VIEW 위임이면 true', async () => {
    const ctx = setup({ mediaView: true });
    await expect(
      canAccessWorshipOrganization({
        ...ctx,
        userId: 9n,
        kind: 'praise',
        organizationId: 3n,
      }),
    ).resolves.toBe(true);
    expect(ctx.hasGrant).toHaveBeenCalledWith(9n, 'MEDIA_VIEW', {
      type: PermissionScopeType.PRAISE,
      id: 3n,
    });
  });

  it('ORG_MANAGE 위임이면 true', async () => {
    const ctx = setup({ orgManage: true });
    await expect(
      canAccessWorshipOrganization({
        ...ctx,
        userId: 9n,
        kind: 'choir',
        organizationId: 4n,
      }),
    ).resolves.toBe(true);
  });

  it('직책 레벨 90 이상이면 true', async () => {
    const ctx = setup({ authorityLevel: 90 });
    await expect(
      canAccessWorshipOrganization({
        ...ctx,
        userId: 9n,
        kind: 'praise',
        organizationId: 3n,
      }),
    ).resolves.toBe(true);
  });

  it('조건이 없으면 false', async () => {
    const ctx = setup({ authorityLevel: 80 });
    await expect(
      canAccessWorshipOrganization({
        ...ctx,
        userId: 9n,
        kind: 'praise',
        organizationId: 3n,
      }),
    ).resolves.toBe(false);
  });

  it('조직이 없으면 false', async () => {
    const ctx = setup({ organization: null });
    await expect(
      canAccessWorshipOrganization({
        ...ctx,
        userId: 9n,
        kind: 'praise',
        organizationId: 3n,
      }),
    ).resolves.toBe(false);
  });
});
