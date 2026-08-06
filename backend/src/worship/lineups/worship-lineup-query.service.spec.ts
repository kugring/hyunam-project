import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { encodeCursor } from '@/common/http';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import * as worshipOrgAccess from '../access/worship-org-access';
import { WorshipLineupQueryService } from './worship-lineup-query.service';

describe('WorshipLineupQueryService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function service(prisma: Record<string, unknown> = {}) {
    return new WorshipLineupQueryService(
      {
        praiseLineup: {
          findMany: jest.fn().mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        praiseLineupAssignment: { findMany: jest.fn().mockResolvedValue([]) },
        choirLineup: {
          findMany: jest.fn().mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        choirLineupAssignment: { findMany: jest.fn().mockResolvedValue([]) },
        ...prisma,
      } as never,
      {} as PermissionGrantService,
      {} as PositionLevelService,
    );
  }

  it('목록은 service_date·id 커서를 쓴다', async () => {
    jest.spyOn(worshipOrgAccess, 'canAccessWorshipOrganization').mockResolvedValue(true);
    const query = service({
      praiseLineup: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 2n,
            praise_id: 1n,
            service_occurrence_id: null,
            service_date: new Date('2026-08-02T00:00:00.000Z'),
            status: 'DRAFT',
            note: null,
            created_by_id: 11n,
          },
          {
            id: 1n,
            praise_id: 1n,
            service_occurrence_id: null,
            service_date: new Date('2026-08-01T00:00:00.000Z'),
            status: 'CONFIRMED',
            note: null,
            created_by_id: 11n,
          },
        ]),
        findFirst: jest.fn(),
      },
    });
    const page = await query.listPraiseLineups({
      actorUserId: 1n,
      praiseId: 1n,
      limit: 1,
    });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['2026-08-02', '2']));
  });

  it('접근 불가면 403이다', async () => {
    jest.spyOn(worshipOrgAccess, 'canAccessWorshipOrganization').mockResolvedValue(false);
    await expect(
      service().listPraiseLineups({ actorUserId: 1n, praiseId: 1n }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('없는 편성은 404이다', async () => {
    jest.spyOn(worshipOrgAccess, 'canAccessWorshipOrganization').mockResolvedValue(true);
    await expect(service().getPraiseLineup(1n, 9n)).rejects.toBeInstanceOf(NotFoundException);
  });
});
