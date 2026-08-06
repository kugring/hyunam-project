import { DepartmentCategory, TeamType } from '@prisma/client';

import type { AuthPrincipal } from '@/identity/auth';

import type { ChurchOrganizationQueryService } from './church-organization-query.service';
import { DepartmentsController } from './departments.controller';
import type { OrganizationMembershipService } from './organization-membership.service';
import type { TeamOrganizationService } from './team-organization.service';

describe('DepartmentsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<ChurchOrganizationQueryService>;
    org?: Partial<TeamOrganizationService>;
    membership?: Partial<OrganizationMembershipService>;
  } = {}) {
    return new DepartmentsController(
      {
        listDepartments: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getDepartment: jest.fn().mockResolvedValue({
          id: '5',
          team_id: '50',
          name: '교육부',
          category: DepartmentCategory.CHURCH_SCHOOL,
          description: null,
          contact: null,
          sort_order: 1,
        }),
        listDepartmentMembers: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getDepartmentMember: jest.fn().mockResolvedValue({
          id: '9',
          user_id: '41',
          role: '간사',
          is_leader: false,
        }),
        ...overrides.query,
      } as ChurchOrganizationQueryService,
      {
        create: jest.fn().mockResolvedValue({
          teamId: 50n,
          organizationId: 5n,
          type: TeamType.DEPARTMENT,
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
          type: TeamType.DEPARTMENT,
          isLeader: false,
        }),
        remove: jest.fn().mockResolvedValue(undefined),
        restore: jest.fn().mockResolvedValue(undefined),
        ...overrides.membership,
      } as OrganizationMembershipService,
    );
  }

  it('create는 Department 필드를 lifecycle에 넘긴다', async () => {
    const create = jest.fn().mockResolvedValue({
      teamId: 50n,
      organizationId: 5n,
      type: TeamType.DEPARTMENT,
    });
    await controller({ org: { create } }).create(principal, {
      name: '교육부',
      category: DepartmentCategory.CHURCH_SCHOOL,
      sort_order: 1,
      description: '설명',
      contact: '010',
    });
    expect(create).toHaveBeenCalledWith({
      actorUserId: 11n,
      type: TeamType.DEPARTMENT,
      name: '교육부',
      category: DepartmentCategory.CHURCH_SCHOOL,
      description: '설명',
      contact: '010',
      sortOrder: 1,
    });
  });

  it('patch는 organizationId를 파싱한다', async () => {
    const update = jest.fn().mockResolvedValue(undefined);
    await controller({ org: { update } }).patch(principal, { id: '5' }, { name: '새이름' });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 11n,
        organizationId: 5n,
        type: TeamType.DEPARTMENT,
        name: '새이름',
      }),
    );
  });

  it('구성원 추가는 user_id를 넘긴다', async () => {
    const add = jest.fn().mockResolvedValue({
      membershipId: 9n,
      organizationId: 5n,
      userId: 41n,
      type: TeamType.DEPARTMENT,
      isLeader: true,
    });
    await controller({ membership: { add } }).addMember(principal, { id: '5' }, {
      user_id: '41',
      role: '리더',
      is_leader: true,
    });
    expect(add).toHaveBeenCalledWith({
      actorUserId: 11n,
      organizationId: 5n,
      type: TeamType.DEPARTMENT,
      userId: 41n,
      role: '리더',
      isLeader: true,
    });
  });

  it('구성원 제외는 deleted를 반환한다', async () => {
    await expect(
      controller().removeMember(principal, { id: '5', memberId: '9' }),
    ).resolves.toEqual({ deleted: true });
  });
});
