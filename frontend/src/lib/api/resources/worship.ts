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
  PRACTICE_COMMENTS_FIXTURE,
  MY_ASSIGNMENTS_FIXTURE,
  type MyAssignmentFixture,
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

export type MyAssignment = MyAssignmentFixture;

/**
 * 홈 할 일. OpenAPI `GET /worship/me/assignments`
 *
 * 팀·예배·편성·가용성을 서버가 한 번에 모아 준다. 예전에는 화면이 세 겹으로 불러
 * 팀 2개·예배 4개면 11번이었다.
 */
export async function listMyAssignments(options?: {
  signal?: AbortSignal;
}): Promise<ApiSuccess<{ items: MyAssignment[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ items: MY_ASSIGNMENTS_FIXTURE }, 'fixture-my-assignments');
  }
  return apiRequest<{ items: MyAssignment[] }>({
    path: '/worship/me/assignments',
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
  params: { q?: string; tag?: string[]; status?: 'ACTIVE' | 'ARCHIVED' },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: SongListItem[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    // fixture에는 보관된 곡이 없다. 빈 목록이 곧 정직한 답이다.
    if (params.status === 'ARCHIVED') return fixtureOk({ items: [] }, 'fixture-songs-archived');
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
  if (params.status !== undefined) query.set('status', params.status);
  for (const tag of params.tag ?? []) query.append('tag', tag);
  const suffix = query.toString() === '' ? '' : `?${query.toString()}`;
  return apiRequest<{ items: SongListItem[] }>({
    path: `/worship/songs${suffix}`,
    signal: options?.signal,
    config,
  });
}

/**
 * 곡 보관·복원. OpenAPI `DELETE|POST /worship/songs/{songId}[/restore]`
 *
 * 삭제가 아니라 **보관**이다. 이미 콘티에 들어간 곡을 지우면 지난 예배 기록이 깨지므로
 * 서버는 참조를 건드리지 않고 `deleted_at`만 세운다 — 새 콘티에서 검색되지 않을 뿐이다.
 */
export async function archiveSong(
  songId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-song-archive');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/songs/${songId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

export async function restoreSong(
  songId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SongDetail>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk(SONG_DETAIL_FIXTURE, 'fixture-song-restore');
  return apiRequest<SongDetail>({
    path: `/worship/songs/${songId}/restore`,
    method: 'POST',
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

/** 예배 등록. OpenAPI `POST /worship/teams/{id}/praises` */
export async function createPraise(
  worshipTeamId: string,
  body: { title: string; scheduled_at: string },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Praise>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      {
        id: `fixture-${Date.now()}`,
        worship_team_id: worshipTeamId,
        title: body.title,
        scheduled_at: body.scheduled_at,
        theme: null,
        scripture_reference: null,
        sermon_note: null,
        word_set_by_user_id: null,
        word_set_at: null,
      },
      'fixture-praise-create',
    );
  }
  return apiRequest<Praise>({
    path: `/worship/teams/${worshipTeamId}/praises`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/**
 * 주제·말씀 입력. OpenAPI `PATCH /worship/praises/{praiseId}/word`
 *
 * 날짜·시각 수정과 **라우트가 다르다.** 쓸 수 있는 사람이 다르기 때문이다 —
 * 날짜는 인도자만, 주제·말씀은 인도자 또는 직책 레벨 90+(목사님)다.
 */
export async function setPraiseWord(
  praiseId: string,
  body: {
    theme?: string | null;
    scripture_reference?: string | null;
    sermon_note?: string | null;
  },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Praise>> {
  const config = getApiConfig();
  if (!config.live) {
    const base = PRAISES_FIXTURE.find((item) => item.id === praiseId) ?? PRAISES_FIXTURE[0];
    return fixtureOk({ ...base, ...body }, 'fixture-praise-word');
  }
  return apiRequest<Praise>({
    path: `/worship/praises/${praiseId}/word`,
    method: 'PATCH',
    body,
    signal: options?.signal,
    config,
  });
}

export type SongTagInput = { name: string; kind: 'GENRE' | 'MOOD' | 'USE' };

/**
 * 곡 등록. OpenAPI `POST /worship/songs`
 *
 * 별칭을 생성 본문에서 함께 받는다. 곡을 만든 뒤 별칭을 따로 붙이게 하면
 * "약할 때 강함되시네 / 주 나의 모든 것"처럼 **처음부터 이름이 둘인 곡**을 두 번에 나눠
 * 넣게 되고, 중간에 그만두면 반쪽만 남는다.
 */
export async function createSong(
  body: { primary_title: string; note?: string | null; aliases?: string[] },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SongDetail>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      {
        ...SONG_DETAIL_FIXTURE,
        id: `fixture-${Date.now()}`,
        primary_title: body.primary_title,
        aliases: (body.aliases ?? []).map((title, index) => ({ id: `a${index}`, title })),
        renditions: [],
        tags: [],
      },
      'fixture-song-create',
    );
  }
  return apiRequest<SongDetail>({
    path: '/worship/songs',
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 별칭 추가. OpenAPI `POST /worship/songs/{songId}/aliases` */
export async function addSongAlias(
  songId: string,
  body: { title: string },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ id: string; title: string }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ id: `a${Date.now()}`, title: body.title }, 'fixture-alias-add');
  }
  return apiRequest<{ id: string; title: string }>({
    path: `/worship/songs/${songId}/aliases`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 별칭 제외. OpenAPI `DELETE /worship/songs/{songId}/aliases/{aliasId}` */
export async function deleteSongAlias(
  songId: string,
  aliasId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-alias-delete');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/songs/${songId}/aliases/${aliasId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

/**
 * 출처본 추가. OpenAPI `POST /worship/songs/{songId}/renditions`
 *
 * 키·유튜브·러닝타임은 `Song`이 아니라 여기 붙는다. 같은 곡이라도 마커스와 어노인팅의
 * 키가 다르기 때문이다(재설계 D-7).
 */
export async function addRendition(
  songId: string,
  body: {
    artist?: string | null;
    original_key?: string | null;
    duration_seconds?: number | null;
    youtube_url?: string | null;
    source_note?: string | null;
  },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SongDetail['renditions'][number]>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      {
        id: `r${Date.now()}`,
        artist: body.artist ?? null,
        original_key: body.original_key ?? null,
        duration_seconds: body.duration_seconds ?? null,
        youtube_url: body.youtube_url ?? null,
        source_note: body.source_note ?? null,
        is_primary: false,
        scores: [],
        parts: [],
      },
      'fixture-rendition-add',
    );
  }
  return apiRequest<SongDetail['renditions'][number]>({
    path: `/worship/songs/${songId}/renditions`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 대표 출처본 지정. OpenAPI `POST /worship/renditions/{renditionId}/primary` */
export async function setPrimaryRendition(
  renditionId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ id: string; is_primary: boolean }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ id: renditionId, is_primary: true }, 'fixture-rendition-primary');
  }
  return apiRequest<{ id: string; is_primary: boolean }>({
    path: `/worship/renditions/${renditionId}/primary`,
    method: 'POST',
    signal: options?.signal,
    config,
  });
}

/** 태그 통째 교체. OpenAPI `PUT /worship/songs/{songId}/tags` */
export async function replaceSongTags(
  songId: string,
  body: { tags: SongTagInput[] },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: Array<{ id: string; name: string; kind: string }> }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { items: body.tags.map((tag, index) => ({ id: `t${index}`, ...tag })) },
      'fixture-song-tags',
    );
  }
  return apiRequest<{ items: Array<{ id: string; name: string; kind: string }> }>({
    path: `/worship/songs/${songId}/tags`,
    method: 'PUT',
    body,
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

/**
 * 연습방 열기. OpenAPI `POST /worship/practice-rooms`
 *
 * 여는 사람은 **인도자만**이고 참가는 팀 전체다 — 방을 여는 건 준비의 일부지만
 * 들어와서 악보 보고 메모하는 건 다 같이 한다.
 */
export async function openPracticeRoom(
  body: { set_list_id: string },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PracticeRoom>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(PRACTICE_ROOM_FIXTURE, 'fixture-practice-open');
  }
  return apiRequest<PracticeRoom>({
    path: '/worship/practice-rooms',
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 연습방 닫기. OpenAPI `POST /worship/practice-rooms/{id}/close` */
export async function closePracticeRoom(
  practiceRoomId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-practice-close');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/practice-rooms/${practiceRoomId}/close`,
    method: 'POST',
    signal: options?.signal,
    config,
  });
}

/** 콘티에 곡 넣기. OpenAPI `POST /worship/setlists/{setlistId}/cues` */
export async function addTrackCue(
  setListId: string,
  body: {
    song_id: string;
    rendition_id?: string | null;
    performance_key?: string | null;
    duration_seconds?: number | null;
  },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Cue>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { ...SETLIST_FIXTURE.cues[0], id: `c${Date.now()}`, song_id: body.song_id },
      'fixture-cue-add',
    );
  }
  return apiRequest<Cue>({
    path: `/worship/setlists/${setListId}/cues`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 곡 사이에 멘트·기도·나눔·말씀·구역 끼우기. OpenAPI `POST .../moments` */
export async function addMomentCue(
  setListId: string,
  body: {
    moment_type: string;
    content?: string | null;
    duration_seconds?: number | null;
  },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Cue>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      {
        ...SETLIST_FIXTURE.cues[2],
        id: `m${Date.now()}`,
        moment_type: body.moment_type,
        content: body.content ?? null,
      },
      'fixture-moment-add',
    );
  }
  return apiRequest<Cue>({
    path: `/worship/setlists/${setListId}/moments`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** Cue 빼기. 남은 순서는 서버가 다시 조밀하게 매긴다. */
export async function deleteCue(
  setListId: string,
  cueId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-cue-delete');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/setlists/${setListId}/cues/${cueId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

/**
 * 진행표 줄 추가·수정·삭제. 응답은 줄이 아니라 **콘티 전체**다 —
 * 합계와 순서가 함께 바뀌므로 한 줄만 받으면 화면이 다시 물어야 한다.
 */
export async function addTrackStep(
  setListId: string,
  cueId: string,
  body: { part_id?: string | null; label?: string | null; repeat_count?: number },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SetList>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk(SETLIST_FIXTURE, 'fixture-track-step-add');
  return apiRequest<SetList>({
    path: `/worship/setlists/${setListId}/cues/${cueId}/track-steps`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

export async function patchTrackStep(
  setListId: string,
  cueId: string,
  stepId: string,
  body: { part_id?: string | null; label?: string | null; repeat_count?: number },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SetList>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk(SETLIST_FIXTURE, 'fixture-track-step-patch');
  return apiRequest<SetList>({
    path: `/worship/setlists/${setListId}/cues/${cueId}/track-steps/${stepId}`,
    method: 'PATCH',
    body,
    signal: options?.signal,
    config,
  });
}

export async function deleteTrackStep(
  setListId: string,
  cueId: string,
  stepId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SetList>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk(SETLIST_FIXTURE, 'fixture-track-step-delete');
  return apiRequest<SetList>({
    path: `/worship/setlists/${setListId}/cues/${cueId}/track-steps/${stepId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

/** 편성 상태·메모. 확정은 잠금이 아니라 되돌릴 수 있다. */
export async function patchLineup(
  lineupId: string,
  body: { status?: 'DRAFT' | 'CONFIRMED'; note?: string | null },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Lineup>> {
  const config = getApiConfig();
  if (!config.live) {
    const base = LINEUPS_FIXTURE['51'];
    return fixtureOk({ ...base, ...body } as Lineup, 'fixture-lineup-patch');
  }
  return apiRequest<Lineup>({
    path: `/worship/lineups/${lineupId}`,
    method: 'PATCH',
    body,
    signal: options?.signal,
    config,
  });
}

/**
 * 자리에 사람 넣기·빼기. OpenAPI `PATCH /worship/lineups/{id}/slots/{slotId}`
 *
 * `user_id: null`은 **비우기**다. 빈 자리도 행으로 남겨야 "이 역할은 아직 미정"이
 * 편성표에 보인다.
 */
export async function patchLineupSlot(
  lineupId: string,
  slotId: string,
  body: { user_id?: string | null; note?: string | null },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<LineupSlot>> {
  const config = getApiConfig();
  if (!config.live) {
    const slot = LINEUPS_FIXTURE['51'].slots[0];
    return fixtureOk({ ...slot, id: slotId, ...body } as LineupSlot, 'fixture-slot-patch');
  }
  return apiRequest<LineupSlot>({
    path: `/worship/lineups/${lineupId}/slots/${slotId}`,
    method: 'PATCH',
    body,
    signal: options?.signal,
    config,
  });
}

/** 세션 역할 추가. 팀이 직접 정의한다 — enum이 아니다. */
export async function addSessionRole(
  worshipTeamId: string,
  body: { name: string; category: string },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SessionRole>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { id: `sr${Date.now()}`, name: body.name, category: body.category, sort_order: 99 },
      'fixture-session-role-add',
    );
  }
  return apiRequest<SessionRole>({
    path: `/worship/teams/${worshipTeamId}/session-roles`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 세션 역할 제외. 지난 편성 기록은 남는다. */
export async function deleteSessionRole(
  worshipTeamId: string,
  roleId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-session-role-delete');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/teams/${worshipTeamId}/session-roles/${roleId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

/** 구성원 제외. 소프트 삭제라 복귀할 수 있다. */
export async function removeTeamMember(
  worshipTeamId: string,
  memberId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-member-remove');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/teams/${worshipTeamId}/members/${memberId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

/** 찬양팀 만들기 (ORG_MANAGE). 성가대도 같은 라우트다. */
export async function createWorshipTeam(
  body: { name: string; description?: string | null },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<WorshipTeam>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      {
        id: `t${Date.now()}`,
        team_id: `o${Date.now()}`,
        name: body.name,
        description: body.description ?? null,
      },
      'fixture-team-create',
    );
  }
  return apiRequest<WorshipTeam>({
    path: '/worship/teams',
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 찬양팀 보관. 지난 예배·콘티는 남는다. */
export async function deleteWorshipTeam(
  worshipTeamId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-team-delete');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/teams/${worshipTeamId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

/**
 * 콘티 깊은 복사. OpenAPI `POST /worship/setlists/{setlistId}/copy`
 *
 * `praise_id`를 주면 그 예배의 콘티가 되고, 비우면 템플릿이 하나 더 생긴다.
 * 참조가 아니라 복사라 이후 수정은 원본에 영향을 주지 않는다(재설계 D-4).
 */
export async function copySetList(
  setListId: string,
  body: { praise_id?: string | null; title?: string },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<SetList>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { ...SETLIST_FIXTURE, id: `s${Date.now()}`, praise_id: body.praise_id ?? null },
      'fixture-setlist-copy',
    );
  }
  return apiRequest<SetList>({
    path: `/worship/setlists/${setListId}/copy`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

export type PracticeComment = {
  id: string;
  practice_room_item_id: string;
  author_user_id: string;
  author_name: string | null;
  content: string;
  created_at: string;
};

/** 연습방 곡 나눔. OpenAPI `GET /worship/practice-room-items/{itemId}/comments` */
export async function listPracticeComments(
  practiceRoomItemId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ items: PracticeComment[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { items: PRACTICE_COMMENTS_FIXTURE[practiceRoomItemId] ?? [] },
      'fixture-practice-comments',
    );
  }
  return apiRequest<{ items: PracticeComment[] }>({
    path: `/worship/practice-room-items/${practiceRoomItemId}/comments`,
    signal: options?.signal,
    config,
  });
}

/** 나눔 작성. 방에 들어올 수 있으면 쓸 수 있다. */
export async function createPracticeComment(
  practiceRoomItemId: string,
  body: { content: string },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PracticeComment>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      {
        id: `c${Date.now()}`,
        practice_room_item_id: practiceRoomItemId,
        author_user_id: '41',
        author_name: '임재혁',
        content: body.content,
        created_at: new Date().toISOString(),
      },
      'fixture-practice-comment-create',
    );
  }
  return apiRequest<PracticeComment>({
    path: `/worship/practice-room-items/${practiceRoomItemId}/comments`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/** 나눔 삭제. 작성자 또는 인도자. */
export async function deletePracticeComment(
  commentId: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const config = getApiConfig();
  if (!config.live) return fixtureOk({ deleted: true }, 'fixture-practice-comment-delete');
  return apiRequest<{ deleted: boolean }>({
    path: `/worship/practice-comments/${commentId}`,
    method: 'DELETE',
    signal: options?.signal,
    config,
  });
}

/** 악보 바이트는 응답에 싣지 않고 파일 스트림으로 따로 받는다. */
export function scoreFileUrl(fileId: string): string {
  const config = getApiConfig();
  return `${config.baseUrl}/files/${fileId}/download`;
}
