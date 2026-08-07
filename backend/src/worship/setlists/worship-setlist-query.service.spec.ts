import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { encodeCursor } from '@/common/http';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import * as worshipOrgAccess from '../access/worship-org-access';
import { WorshipSetlistQueryService } from './worship-setlist-query.service';

describe('WorshipSetlistQueryService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function service(prisma: Record<string, unknown> = {}) {
    return new WorshipSetlistQueryService(
      {
        praiseSetlist: {
          findMany: jest.fn().mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        praiseSetlistItem: { findMany: jest.fn().mockResolvedValue([]) },
        choirSetlist: {
          findMany: jest.fn().mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        choirSetlistPiece: { findMany: jest.fn().mockResolvedValue([]) },
        ...prisma,
      } as never,
      {} as PermissionGrantService,
      {} as PositionLevelService,
    );
  }

  it('목록은 service_date·id 커서를 쓴다', async () => {
    jest.spyOn(worshipOrgAccess, 'canAccessWorshipOrganization').mockResolvedValue(true);
    const query = service({
      praiseSetlist: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 2n,
            praise_id: 1n,
            service_occurrence_id: null,
            title: 'A',
            service_date: new Date('2026-08-02T00:00:00.000Z'),
            scripture_reference: null,
            theme: null,
            leader_note: null,
            created_by_id: 11n,
          },
          {
            id: 1n,
            praise_id: 1n,
            service_occurrence_id: null,
            title: 'B',
            service_date: new Date('2026-08-01T00:00:00.000Z'),
            scripture_reference: null,
            theme: null,
            leader_note: null,
            created_by_id: 11n,
          },
        ]),
        findFirst: jest.fn(),
      },
    });
    const page = await query.listPraiseSetlists({
      actorUserId: 1n,
      praiseId: 1n,
      limit: 1,
    });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['2026-08-02', '2']));
    expect(page.items[0]).not.toHaveProperty('total_duration_seconds');
  });

  it('상세는 duration 합과 미정 개수를 붙인다', async () => {
    jest.spyOn(worshipOrgAccess, 'canAccessWorshipOrganization').mockResolvedValue(true);
    const query = service({
      praiseSetlist: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({
          id: 9n,
          praise_id: 1n,
          service_occurrence_id: null,
          title: '콘티',
          service_date: new Date('2026-08-09T00:00:00.000Z'),
          scripture_reference: null,
          theme: null,
          leader_note: null,
          created_by_id: 11n,
        }),
      },
      praiseSetlistItem: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 1n,
            song_id: 10n,
            sort_order: 1,
            performance_key: null,
            tempo_note: null,
            repeat_note: null,
            duration_seconds: 120,
            source_score_file_id: null,
          },
          {
            id: 2n,
            song_id: 11n,
            sort_order: 2,
            performance_key: null,
            tempo_note: null,
            repeat_note: null,
            duration_seconds: null,
            source_score_file_id: null,
          },
          {
            id: 3n,
            song_id: 12n,
            sort_order: 3,
            performance_key: null,
            tempo_note: null,
            repeat_note: null,
            duration_seconds: 60,
            source_score_file_id: null,
          },
        ]),
      },
    });

    const detail = await query.getPraiseSetlist(1n, 9n);
    expect(detail.total_duration_seconds).toBe(180);
    expect(detail.duration_unknown_count).toBe(1);
    expect(detail.items).toHaveLength(3);
  });

  it('접근 불가면 403이다', async () => {
    jest.spyOn(worshipOrgAccess, 'canAccessWorshipOrganization').mockResolvedValue(false);
    await expect(
      service().listPraiseSetlists({ actorUserId: 1n, praiseId: 1n }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('없는 콘티는 404이다', async () => {
    jest.spyOn(worshipOrgAccess, 'canAccessWorshipOrganization').mockResolvedValue(true);
    await expect(service().getPraiseSetlist(1n, 9n)).rejects.toBeInstanceOf(NotFoundException);
  });
});
