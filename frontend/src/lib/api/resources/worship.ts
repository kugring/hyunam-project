import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';
import { fixtureOk } from '@/lib/api/fixtures';
import {
  LINEUPS_FIXTURE,
  PRAISES_FIXTURE,
  WORSHIP_TEAMS_FIXTURE,
  type LineupFixture,
  type PraiseFixture,
  type WorshipTeamFixture,
} from '@/lib/api/fixtures/worship';

export type WorshipTeam = WorshipTeamFixture;
export type Praise = PraiseFixture;
export type Lineup = LineupFixture;
export type LineupSlot = Lineup['slots'][number];

/** 접근 가능한 찬양팀. OpenAPI `GET /worship/teams` */
export async function listWorshipTeams(options?: {
  signal?: AbortSignal;
}): Promise<ApiSuccess<{ items: WorshipTeam[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ items: WORSHIP_TEAMS_FIXTURE }, 'fixture-worship-teams');
  }
  return apiRequest<{ items: WorshipTeam[] }>({
    path: '/worship/teams',
    signal: options?.signal,
    config,
  });
}

/** 예배 목록(월 범위). OpenAPI `GET /worship/teams/{id}/praises` */
export async function listPraises(
  worshipTeamId: string,
  options?: { from?: string; to?: string; signal?: AbortSignal },
): Promise<ApiSuccess<{ items: Praise[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { items: PRAISES_FIXTURE.filter((praise) => praise.worship_team_id === worshipTeamId) },
      'fixture-praises',
    );
  }
  const query = new URLSearchParams();
  if (options?.from !== undefined) query.set('from', options.from);
  if (options?.to !== undefined) query.set('to', options.to);
  const suffix = query.toString() === '' ? '' : `?${query.toString()}`;
  return apiRequest<{ items: Praise[] }>({
    path: `/worship/teams/${worshipTeamId}/praises${suffix}`,
    signal: options?.signal,
    config,
  });
}

/** 편성 조회. 슬롯마다 그날 가용성이 함께 온다. OpenAPI `GET /worship/praises/{praiseId}/lineup` */
export async function getLineup(
  praiseId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Lineup>> {
  const config = getApiConfig();
  if (!config.live) {
    const lineup = LINEUPS_FIXTURE[praiseId];
    if (lineup === undefined) {
      return fixtureOk(
        {
          id: '0',
          praise_id: praiseId,
          status: 'DRAFT',
          note: null,
          slots: [],
          unassigned_count: 0,
        } satisfies Lineup,
        'fixture-lineup-empty',
      );
    }
    return fixtureOk(lineup, 'fixture-lineup');
  }
  return apiRequest<Lineup>({
    path: `/worship/praises/${praiseId}/lineup`,
    signal: options?.signal,
    config,
  });
}
