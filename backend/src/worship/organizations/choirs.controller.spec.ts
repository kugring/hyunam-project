import { ChoirVoicePart, TeamType } from '@prisma/client';

import type { OrganizationMembershipService, TeamOrganizationService } from '@/church/teams';
import type { AuthPrincipal } from '@/identity/auth';

import { ChoirsController } from './choirs.controller';
import type { WorshipOrganizationQueryService } from './worship-organization-query.service';

describe('ChoirsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<WorshipOrganizationQueryService>;
    org?: Partial<TeamOrganizationService>;
    membership?: Partial<OrganizationMembershipService>;
  } = {}) {
    return new ChoirsController(
      {
        listChoirs: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getChoir: jest.fn().mockResolvedValue({
          id: '7',
          team_id: '70',
          name: '성가대',
          description: null,
        }),
        listChoirMembers: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getChoirMember: jest.fn().mockResolvedValue({
          id: '3',
          user_id: '41',
          voice_part: ChoirVoicePart.SOPRANO,
          is_conductor: false,
          is_accompanist: false,
          is_leader: false,
          joined_at: null,
        }),
        ...overrides.query,
      } as WorshipOrganizationQueryService,
      {
        create: jest.fn().mockResolvedValue({
          teamId: 70n,
          organizationId: 7n,
          type: TeamType.CHOIR,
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
          type: TeamType.CHOIR,
          isLeader: false,
        }),
        remove: jest.fn().mockResolvedValue(undefined),
        restore: jest.fn().mockResolvedValue(undefined),
        ...overrides.membership,
      } as OrganizationMembershipService,
    );
  }

  it('구성원 추가는 voice_part를 필수 전달한다', async () => {
    const add = jest.fn().mockResolvedValue({
      membershipId: 3n,
      organizationId: 7n,
      userId: 41n,
      type: TeamType.CHOIR,
      isLeader: false,
    });
    await controller({ membership: { add } }).addMember(principal, { id: '7' }, {
      user_id: '41',
      voice_part: ChoirVoicePart.TENOR,
      is_conductor: true,
    });
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        type: TeamType.CHOIR,
        voicePart: ChoirVoicePart.TENOR,
        isConductor: true,
        userId: 41n,
      }),
    );
  });

  it('restore는 CHOIR lifecycle을 호출한다', async () => {
    const restore = jest.fn().mockResolvedValue(undefined);
    await controller({ org: { restore } }).restore(principal, { id: '7' });
    expect(restore).toHaveBeenCalledWith({
      actorUserId: 11n,
      organizationId: 7n,
      type: TeamType.CHOIR,
    });
  });
});
