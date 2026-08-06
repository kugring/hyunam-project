import { TeamType } from '@prisma/client';

import type { OrganizationMembershipService, TeamOrganizationService } from '@/church/teams';
import type { AuthPrincipal } from '@/identity/auth';

import { PraisesController } from './praises.controller';
import type { WorshipOrganizationQueryService } from './worship-organization-query.service';

describe('PraisesController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<WorshipOrganizationQueryService>;
    org?: Partial<TeamOrganizationService>;
    membership?: Partial<OrganizationMembershipService>;
  } = {}) {
    return new PraisesController(
      {
        listPraises: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getPraise: jest.fn().mockResolvedValue({
          id: '5',
          team_id: '50',
          name: '찬양',
          description: null,
        }),
        listPraiseMembers: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getPraiseMember: jest.fn().mockResolvedValue({
          id: '9',
          user_id: '41',
          part: 'keys',
          is_leader: false,
          joined_at: null,
        }),
        ...overrides.query,
      } as WorshipOrganizationQueryService,
      {
        create: jest.fn().mockResolvedValue({
          teamId: 50n,
          organizationId: 5n,
          type: TeamType.PRAISE,
        }),
        update: jest.fn().mockResolvedValue(undefined),
        delete: jest.fn().mockResolvedValue(undefined),
        restore: jest.fn().mockResolvedValue(undefined),
        ...overrides.org,
      } as TeamOrganizationService,
      {
        add: jest.fn().mockResolvedValue({
          membershipId: 9n,
          organizationId: 5n,
          userId: 41n,
          type: TeamType.PRAISE,
          isLeader: false,
        }),
        remove: jest.fn().mockResolvedValue(undefined),
        restore: jest.fn().mockResolvedValue(undefined),
        ...overrides.membership,
      } as OrganizationMembershipService,
    );
  }

  it('create는 PRAISE lifecycle을 호출한다', async () => {
    const create = jest.fn().mockResolvedValue({
      teamId: 50n,
      organizationId: 5n,
      type: TeamType.PRAISE,
    });
    await controller({ org: { create } }).create(principal, {
      name: '찬양',
      description: null,
    });
    expect(create).toHaveBeenCalledWith({
      actorUserId: 11n,
      type: TeamType.PRAISE,
      name: '찬양',
      description: null,
    });
  });

  it('구성원 추가는 part·joined_at을 넘긴다', async () => {
    const add = jest.fn().mockResolvedValue({
      membershipId: 9n,
      organizationId: 5n,
      userId: 41n,
      type: TeamType.PRAISE,
      isLeader: false,
    });
    await controller({ membership: { add } }).addMember(principal, { id: '5' }, {
      user_id: '41',
      part: 'keys',
      joined_at: '2026-08-01T00:00:00.000Z',
    });
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 11n,
        organizationId: 5n,
        type: TeamType.PRAISE,
        userId: 41n,
        part: 'keys',
        joinedAt: new Date('2026-08-01T00:00:00.000Z'),
      }),
    );
  });

  it('삭제는 deleted를 반환한다', async () => {
    await expect(controller().remove(principal, { id: '5' })).resolves.toEqual({
      deleted: true,
    });
  });
});
