import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';
import { fixtureOk } from '@/lib/api/fixtures';
import {
  LINEUPS_FIXTURE,
  PRAISES_FIXTURE,
  WORSHIP_TEAMS_FIXTURE,
  AVAILABILITY_FIXTURE,
  SESSION_ROLES_FIXTURE,
  PRAISE_COMMENTS_FIXTURE,
  SETLIST_FIXTURE,
  type AvailabilityFixture,
  type SessionRoleFixture,
  type LineupFixture,
  type PraiseCommentFixture,
  type PraiseFixture,
  type SetListFixture,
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

export type SetList = SetListFixture;
export type Cue = SetList['cues'][number];
export type TrackStep = Cue['track_steps'][number];
export type PraiseComment = PraiseCommentFixture;

/** 예배 상세. OpenAPI `GET /worship/praises/{praiseId}` */
export async function getPraise(
  praiseId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Praise>> {
  const config = getApiConfig();
  if (!config.live) {
    const praise = PRAISES_FIXTURE.find((item) => item.id === praiseId);
    if (praise === undefined) throw new Error('예배를 찾을 수 없습니다.');
    return fixtureOk(praise, 'fixture-praise');
  }
  return apiRequest<Praise>({
    path: `/worship/praises/${praiseId}`,
    signal: options?.signal,
    config,
  });
}

/** 예배 콘티. OpenAPI `GET /worship/praises/{praiseId}/setlist` */
export async function getSetListByPraise(
  praiseId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SetList>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ ...SETLIST_FIXTURE, praise_id: praiseId }, 'fixture-setlist');
  }
  return apiRequest<SetList>({
    path: `/worship/praises/${praiseId}/setlist`,
    signal: options?.signal,
    config,
  });
}

/** 의견·곡 추천. OpenAPI `GET /worship/praises/{praiseId}/comments` */
export async function listPraiseComments(
  praiseId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: PraiseComment[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ items: PRAISE_COMMENTS_FIXTURE }, 'fixture-praise-comments');
  }
  return apiRequest<{ items: PraiseComment[] }>({
    path: `/worship/praises/${praiseId}/comments`,
    signal: options?.signal,
    config,
  });
}

/**
 * Cue 일괄 재배열. 개별 `sort_order` PATCH는 없다 —
 * 두 칸을 맞바꾸면 중간 상태에서 활성 유일 제약이 터진다.
 * OpenAPI `POST /worship/setlists/{setlistId}/cues/reorder`
 */
export async function reorderCues(
  setListId: string,
  body: { ordered_ids: string[]; expected_item_count: number },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SetList>> {
  const config = getApiConfig();
  if (!config.live) {
    const byId = new Map(SETLIST_FIXTURE.cues.map((c) => [c.id, c]));
    const cues = body.ordered_ids
      .map((id, index) => {
        const found = byId.get(id);
        return found === undefined ? undefined : { ...found, sort_order: index + 1 };
      })
      .filter((c): c is Cue => c !== undefined);
    return fixtureOk({ ...SETLIST_FIXTURE, cues }, 'fixture-reorder');
  }
  return apiRequest<SetList>({
    path: `/worship/setlists/${setListId}/cues/reorder`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

export type Availability = AvailabilityFixture;
export type SessionRole = SessionRoleFixture;

/** 팀 월별 가용성. OpenAPI `GET /worship/teams/{id}/availability` */
export async function listAvailability(
  worshipTeamId: string,
  params: { year: number; month: number },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: Availability[] }>> {
  const config = getApiConfig();
  const prefix = `${params.year}-${String(params.month).padStart(2, '0')}`;
  if (!config.live) {
    return fixtureOk(
      { items: AVAILABILITY_FIXTURE.filter((a) => a.target_date.startsWith(prefix)) },
      'fixture-availability',
    );
  }
  return apiRequest<{ items: Availability[] }>({
    path: `/worship/teams/${worshipTeamId}/availability?year=${params.year}&month=${params.month}`,
    signal: options?.signal,
    config,
  });
}

/**
 * 본인 가용성 월 단위 교체. **본인만** 쓸 수 있고 서버가 그걸 판정한다.
 * OpenAPI `PUT /worship/teams/{id}/availability`
 */
export async function replaceAvailability(
  worshipTeamId: string,
  body: {
    year: number;
    month: number;
    entries: Array<{ date: string; status: Availability['status']; note?: string | null }>;
  },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: Availability[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      {
        items: body.entries.map((entry, index) => ({
          id: `local-${index}`,
          user_id: '11',
          user_name: '나',
          target_date: entry.date,
          status: entry.status,
          note: entry.note ?? null,
        })),
      },
      'fixture-availability-put',
    );
  }
  return apiRequest<{ items: Availability[] }>({
    path: `/worship/teams/${worshipTeamId}/availability`,
    method: 'PUT',
    body,
    signal: options?.signal,
    config,
  });
}

/** 세션 역할 목록. OpenAPI `GET /worship/teams/{id}/session-roles` */
export async function listSessionRoles(
  worshipTeamId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: SessionRole[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ items: SESSION_ROLES_FIXTURE }, 'fixture-session-roles');
  }
  return apiRequest<{ items: SessionRole[] }>({
    path: `/worship/teams/${worshipTeamId}/session-roles`,
    signal: options?.signal,
    config,
  });
}
