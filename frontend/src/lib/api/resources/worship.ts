import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';
import { fixtureOk } from '@/lib/api/fixtures';
import {
  LINEUPS_FIXTURE,
  PRAISES_FIXTURE,
  WORSHIP_TEAMS_FIXTURE,
  AVAILABILITY_FIXTURE,
  PRACTICE_ROOM_FIXTURE,
  SONGS_FIXTURE,
  SONG_DETAIL_FIXTURE,
  SONG_USAGES_FIXTURE,
  SESSION_ROLES_FIXTURE,
  PRAISE_COMMENTS_FIXTURE,
  SETLIST_FIXTURE,
  SETLIST_TEMPLATES_FIXTURE,
  WORSHIP_TEAM_MEMBERS_FIXTURE,
  type AvailabilityFixture,
  type SetListTemplateFixture,
  type WorshipTeamMemberFixture,
  type PracticeRoomFixture,
  type SongListItemFixture,
  type SongDetailFixture,
  type SongUsageFixture,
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

export type WorshipTeamMember = WorshipTeamMemberFixture;
export type SetListTemplate = SetListTemplateFixture;

/** 팀 단건. OpenAPI `GET /worship/teams/{id}` */
export async function getWorshipTeam(
  worshipTeamId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<WorshipTeam>> {
  const config = getApiConfig();
  if (!config.live) {
    const team = WORSHIP_TEAMS_FIXTURE.find((item) => item.id === worshipTeamId);
    return fixtureOk(team ?? WORSHIP_TEAMS_FIXTURE[0], 'fixture-worship-team');
  }
  return apiRequest<WorshipTeam>({
    path: `/worship/teams/${worshipTeamId}`,
    signal: options?.signal,
    config,
  });
}

/**
 * 팀 구성원. OpenAPI `GET /worship/teams/{id}/members`
 *
 * 화면이 "내가 인도자인가"를 판단하는 근거도 여기다 — 팀 응답에 뷰어 역할을 넣지 않고
 * 어차피 명단이 필요한 화면에서 내 항목을 찾는다.
 */
export async function listWorshipTeamMembers(
  worshipTeamId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: WorshipTeamMember[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { items: WORSHIP_TEAM_MEMBERS_FIXTURE[worshipTeamId] ?? [] },
      'fixture-worship-team-members',
    );
  }
  return apiRequest<{ items: WorshipTeamMember[] }>({
    path: `/worship/teams/${worshipTeamId}/members`,
    signal: options?.signal,
    config,
  });
}

/** `praise_id`가 NULL인 콘티. OpenAPI `GET /worship/teams/{id}/setlist-templates` */
export async function listSetListTemplates(
  worshipTeamId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: SetListTemplate[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { items: SETLIST_TEMPLATES_FIXTURE[worshipTeamId] ?? [] },
      'fixture-setlist-templates',
    );
  }
  return apiRequest<{ items: SetListTemplate[] }>({
    path: `/worship/teams/${worshipTeamId}/setlist-templates`,
    signal: options?.signal,
    config,
  });
}

export type SongListItem = SongListItemFixture;
export type SongDetail = SongDetailFixture;
export type SongUsage = SongUsageFixture;

/** 곡 검색. 별칭도 함께 매칭하고 걸린 별칭을 알려준다. OpenAPI `GET /worship/songs` */
export async function listSongs(
  params: { q?: string; tag?: string[] },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: SongListItem[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    const q = params.q?.trim() ?? '';
    const items = SONGS_FIXTURE.filter((song) => {
      if (q === '') return true;
      return song.primary_title.includes(q) || (song.primary_artist ?? '').includes(q);
    }).filter((song) =>
      params.tag === undefined || params.tag.length === 0
        ? true
        : params.tag.every((tag) => song.tags.includes(tag)),
    );
    // 별칭 매칭 흉내 — "주 나의 모든 것"으로 찾으면 "약할 때 강함되시네"가 걸린다.
    if (q !== '' && '주 나의 모든 것'.includes(q) && !items.some((s) => s.id === '82')) {
      const aliased = SONGS_FIXTURE.find((s) => s.id === '82');
      if (aliased !== undefined) items.push({ ...aliased, matched_alias: '주 나의 모든 것' });
    }
    return fixtureOk({ items }, 'fixture-songs');
  }
  const query = new URLSearchParams();
  if (params.q !== undefined && params.q !== '') query.set('q', params.q);
  for (const tag of params.tag ?? []) query.append('tag', tag);
  const suffix = query.toString() === '' ? '' : `?${query.toString()}`;
  return apiRequest<{ items: SongListItem[] }>({
    path: `/worship/songs${suffix}`,
    signal: options?.signal,
    config,
  });
}

/** 곡 상세. OpenAPI `GET /worship/songs/{songId}` */
export async function getSong(
  songId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SongDetail>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ ...SONG_DETAIL_FIXTURE, id: songId }, 'fixture-song-detail');
  }
  return apiRequest<SongDetail>({
    path: `/worship/songs/${songId}`,
    signal: options?.signal,
    config,
  });
}

/** 이 곡을 부른 예배 이력. OpenAPI `GET /worship/songs/{songId}/usages` */
export async function listSongUsages(
  songId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: SongUsage[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ items: SONG_USAGES_FIXTURE }, 'fixture-song-usages');
  }
  return apiRequest<{ items: SongUsage[] }>({
    path: `/worship/songs/${songId}/usages`,
    signal: options?.signal,
    config,
  });
}

export type PracticeRoom = PracticeRoomFixture;
export type PracticeRoomItem = PracticeRoom['items'][number];

/** 연습방 상세. OpenAPI `GET /worship/practice-rooms/{id}` */
export async function getPracticeRoom(
  practiceRoomId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PracticeRoom>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ ...PRACTICE_ROOM_FIXTURE, id: practiceRoomId }, 'fixture-practice-room');
  }
  return apiRequest<PracticeRoom>({
    path: `/worship/practice-rooms/${practiceRoomId}`,
    signal: options?.signal,
    config,
  });
}

/** 악보 바이트는 응답에 싣지 않고 파일 스트림으로 따로 받는다. */
export function scoreFileUrl(fileId: string): string {
  const config = getApiConfig();
  return `${config.baseUrl}/files/${fileId}/download`;
}
