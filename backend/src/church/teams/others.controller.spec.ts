import { TeamType } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import type { ChurchOrganizationQueryService } from './church-organization-query.service';
import type { OrganizationMembershipService } from './organization-membership.service';
import { OthersController } from './others.controller';
import type { TeamOrganizationService } from './team-organization.service';

describe('OthersController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<ChurchOrganizationQueryService>;
    org?: Partial<TeamOrganizationService>;
    membership?: Partial<OrganizationMembershipService>;
  } = {}) {
    return new OthersController(
      {
        listOthers: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getOther: jest.fn().mockResolvedValue({
          id: '7',
          team_id: '70',
          name: '기타',
          description: null,
        }),
        listOtherMembers: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getOtherMember: jest.fn().mockResolvedValue({
          id: '3',
          user_id: '41',
          role: null,
          is_leader: false,
        }),
        ...overrides.query,
      } as ChurchOrganizationQueryService,
      {
        create: jest.fn().mockResolvedValue({
          teamId: 70n,
          organizationId: 7n,
          type: TeamType.OTHER,
        }),
        update: jest.fn().mockResolvedValue(undefined),
        delete: jest.fn().mockResolvedValue(undefined),
        restore: jest.fn().mockResolvedValue(undefined),
        ...overrides.org,
      } as TeamOrganizationService,
      {
        add: jest.fn().mockResolvedValue({
          membershipId: 3n,
          organizationId: 7n,
          userId: 41n,
          type: TeamType.OTHER,
          isLeader: false,
        }),
        remove: jest.fn().mockResolvedValue(undefined),
        restore: jest.fn().mockResolvedValue(undefined),
        ...overrides.membership,
      } as OrganizationMembershipService,
    );
  }

  it('create는 OTHER 유형으로 lifecycle을 호출한다', async () => {
    const create = jest.fn().mockResolvedValue({
      teamId: 70n,
      organizationId: 7n,
      type: TeamType.OTHER,
    });
    await controller({ org: { create } }).create(principal, {
      name: '기타',
      description: null,
    });
    expect(create).toHaveBeenCalledWith({
      actorUserId: 11n,
      type: TeamType.OTHER,
      name: '기타',
      description: null,
    });
  });

  it('restore는 복원 후 상세를 반환한다', async () => {
    const restore = jest.fn().mockResolvedValue(undefined);
    const getOther = jest.fn().mockResolvedValue({
      id: '7',
      team_id: '70',
      name: '기타',
      description: null,
    });
    await expect(
      controller({ org: { restore }, query: { getOther } }).restore(principal, { id: '7' }),
    ).resolves.toEqual({
      id: '7',
      team_id: '70',
      name: '기타',
      description: null,
    });
    expect(restore).toHaveBeenCalledWith({
      actorUserId: 11n,
      organizationId: 7n,
      type: TeamType.OTHER,
    });
  });

  it('구성원 복귀는 membershipId를 넘긴다', async () => {
    const restore = jest.fn().mockResolvedValue(undefined);
    await controller({ membership: { restore } }).restoreMember(principal, {
      id: '7',
      memberId: '3',
    });
    expect(restore).toHaveBeenCalledWith({
      actorUserId: 11n,
      organizationId: 7n,
      membershipId: 3n,
      type: TeamType.OTHER,
    });
  });
});
