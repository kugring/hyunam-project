/**
 * 워십 fixture. `VITE_API_LIVE`가 꺼져 있을 때 화면이 실데이터 모양으로 서도록 한다.
 *
 * 값은 재설계안 §7.3 홈 예시를 그대로 옮겼다 — 화면을 볼 때
 * "이 카드가 왜 있는지"가 데이터에서 바로 읽혀야 한다.
 */

export interface WorshipTeamFixture {
  id: string;
  team_id: string;
  name: string;
  description: string | null;
}

export interface PraiseFixture {
  id: string;
  worship_team_id: string;
  title: string;
  scheduled_at: string;
  theme: string | null;
  scripture_reference: string | null;
  sermon_note: string | null;
  word_set_by_user_id: string | null;
  word_set_at: string | null;
}

export interface LineupSlotFixture {
  id: string;
  session_role_id: string;
  session_role_name: string;
  user_id: string | null;
  user_name: string | null;
  note: string | null;
  availability_status: 'AVAILABLE' | 'UNAVAILABLE' | 'MAYBE' | null;
  availability_note: string | null;
}

export interface LineupFixture {
  id: string;
  praise_id: string;
  status: 'DRAFT' | 'CONFIRMED';
  note: string | null;
  slots: LineupSlotFixture[];
  unassigned_count: number;
}

export const WORSHIP_TEAMS_FIXTURE: WorshipTeamFixture[] = [
  {
    id: '31',
    team_id: '21',
    name: '청년부 찬양팀',
    description: '주일 3부 예배',
  },
  {
    id: '32',
    team_id: '22',
    name: '시온 성가대',
    description: '주일 1부 예배',
  },
];

/** 실제 주일(일요일)에 맞춘다. 오늘을 2026-08-08(토)로 보면 D-1·D-8이다. */
export const PRAISES_FIXTURE: PraiseFixture[] = [
  {
    id: '51',
    worship_team_id: '31',
    title: '주일 3부',
    scheduled_at: '2026-08-09T02:00:00.000Z',
    theme: '은혜',
    scripture_reference: '롬 5:8',
    sermon_note: null,
    word_set_by_user_id: '12',
    word_set_at: '2026-08-05T01:00:00.000Z',
  },
  {
    id: '52',
    worship_team_id: '31',
    title: '주일 3부',
    scheduled_at: '2026-08-16T02:00:00.000Z',
    theme: null,
    scripture_reference: null,
    sermon_note: null,
    word_set_by_user_id: null,
    word_set_at: null,
  },
];

export const LINEUPS_FIXTURE: Record<string, LineupFixture> = {
  '51': {
    id: '101',
    praise_id: '51',
    status: 'CONFIRMED',
    note: null,
    slots: [
      {
        id: '111',
        session_role_id: '41',
        session_role_name: '메인 건반',
        user_id: '11',
        user_name: '임재혁',
        note: null,
        availability_status: null,
        availability_note: null,
      },
      {
        id: '112',
        session_role_id: '42',
        session_role_name: '드럼',
        user_id: '22',
        user_name: '김현우',
        note: null,
        availability_status: 'MAYBE',
        availability_note: '시험기간이라 늦게 도착',
      },
    ],
    unassigned_count: 0,
  },
  '52': {
    id: '102',
    praise_id: '52',
    status: 'DRAFT',
    note: null,
    slots: [
      {
        id: '113',
        session_role_id: '41',
        session_role_name: '메인 건반',
        user_id: null,
        user_name: null,
        note: null,
        availability_status: null,
        availability_note: null,
      },
      {
        id: '114',
        session_role_id: '42',
        session_role_name: '드럼',
        user_id: null,
        user_name: null,
        note: null,
        availability_status: null,
        availability_note: null,
      },
    ],
    unassigned_count: 2,
  },
};

export interface TrackStepFixture {
  id: string;
  sort_order: number;
  part_id: string | null;
  part_code: string | null;
  label: string | null;
  repeat_count: number;
  note: string | null;
}

export interface CueFixture {
  id: string;
  sort_order: number;
  kind: 'TRACK' | 'MOMENT';
  song_id: string | null;
  song_title: string | null;
  rendition_id: string | null;
  rendition_artist: string | null;
  performance_key: string | null;
  moment_type: string | null;
  content: string | null;
  assigned_user_id: string | null;
  exit_type: string;
  exit_key: string | null;
  exit_note: string | null;
  duration_seconds: number | null;
  note: string | null;
  track_steps: TrackStepFixture[];
}

export interface SetListFixture {
  id: string;
  praise_id: string | null;
  worship_team_id: string;
  title: string;
  note: string | null;
  cues: CueFixture[];
  total_duration_seconds: number;
  duration_unknown_count: number;
}

export interface PraiseCommentFixture {
  id: string;
  author_user_id: string;
  author_name: string | null;
  content: string;
  song_id: string | null;
  song_title: string | null;
  parent_id: string | null;
  created_at: string;
}

function cue(over: Partial<CueFixture> & Pick<CueFixture, 'id' | 'sort_order' | 'kind'>): CueFixture {
  return {
    song_id: null,
    song_title: null,
    rendition_id: null,
    rendition_artist: null,
    performance_key: null,
    moment_type: null,
    content: null,
    assigned_user_id: null,
    exit_type: 'STOP',
    exit_key: null,
    exit_note: null,
    duration_seconds: null,
    note: null,
    track_steps: [],
    ...over,
  };
}

/** 재설계 §4.8 예시를 그대로 옮겼다 — 곡과 멘트가 한 순서 위에 섞인다. */
export const SETLIST_FIXTURE: SetListFixture = {
  id: '71',
  praise_id: '51',
  worship_team_id: '31',
  title: '8/9 주일 3부',
  note: null,
  cues: [
    cue({
      id: '61',
      sort_order: 1,
      kind: 'TRACK',
      song_id: '81',
      song_title: '주 은혜임을',
      rendition_artist: '마커스워십',
      performance_key: 'D',
      duration_seconds: 300,
      track_steps: [
        { id: '95', sort_order: 1, part_id: '101', part_code: 'INTRO', label: null, repeat_count: 1, note: '건반 솔로' },
        { id: '96', sort_order: 2, part_id: '102', part_code: 'A', label: null, repeat_count: 1, note: null },
        { id: '97', sort_order: 3, part_id: '103', part_code: 'B', label: null, repeat_count: 2, note: '2회차부터 드럼' },
      ],
    }),
    cue({
      id: '62',
      sort_order: 2,
      kind: 'TRACK',
      song_id: '82',
      song_title: '약할 때 강함되시네',
      rendition_artist: '어노인팅',
      performance_key: 'D',
      duration_seconds: 360,
      exit_type: 'SEGUE',
      exit_note: '드럼 필인 신호로 다음 곡',
    }),
    cue({
      id: '63',
      sort_order: 3,
      kind: 'MOMENT',
      moment_type: 'SPEECH',
      content: '인도자 멘트',
      duration_seconds: 120,
    }),
    cue({
      id: '64',
      sort_order: 4,
      kind: 'MOMENT',
      moment_type: 'PRAYER',
      content: '대표 기도 — 지혜',
      assigned_user_id: '23',
    }),
    cue({ id: '65', sort_order: 5, kind: 'MOMENT', moment_type: 'SECTION', content: '말씀' }),
    cue({
      id: '66',
      sort_order: 6,
      kind: 'TRACK',
      song_id: '83',
      song_title: '나 무엇과도 주님을 바꾸지 않으리',
      rendition_artist: '제이어스',
      performance_key: 'G',
      duration_seconds: 240,
    }),
  ],
  total_duration_seconds: 1020,
  duration_unknown_count: 1,
};

export const PRAISE_COMMENTS_FIXTURE: PraiseCommentFixture[] = [
  {
    id: '131',
    author_user_id: '22',
    author_name: '김현우',
    content: '결단 찬양으로 이 곡 어떨까요?',
    song_id: '84',
    song_title: '주님 다시 오실 때까지',
    parent_id: null,
    created_at: '2026-08-06T09:00:00.000Z',
  },
  {
    id: '132',
    author_user_id: '11',
    author_name: '임재혁',
    content: '좋아요. 키만 한 음 내려서 보죠.',
    song_id: null,
    song_title: null,
    parent_id: '131',
    created_at: '2026-08-06T10:00:00.000Z',
  },
];

export interface AvailabilityFixture {
  id: string;
  user_id: string;
  user_name: string | null;
  target_date: string;
  status: 'AVAILABLE' | 'UNAVAILABLE' | 'MAYBE';
  note: string | null;
}

/** `user_id: 41`은 AUTH_ME_FIXTURE와 같은 사람이다 — "내 일정" 화면이 비지 않게 맞춘다. */
export const AVAILABILITY_FIXTURE: AvailabilityFixture[] = [
  {
    id: '120',
    user_id: '41',
    user_name: '임재혁',
    target_date: '2026-08-09',
    status: 'AVAILABLE',
    note: null,
  },
  {
    id: '124',
    user_id: '41',
    user_name: '임재혁',
    target_date: '2026-08-23',
    status: 'UNAVAILABLE',
    note: '가족 여행',
  },
  {
    id: '121',
    user_id: '11',
    user_name: '임재혁',
    target_date: '2026-08-09',
    status: 'AVAILABLE',
    note: null,
  },
  {
    id: '122',
    user_id: '22',
    user_name: '김현우',
    target_date: '2026-08-09',
    status: 'MAYBE',
    note: '시험기간이라 늦게 도착',
  },
  {
    id: '123',
    user_id: '22',
    user_name: '김현우',
    target_date: '2026-08-16',
    status: 'UNAVAILABLE',
    note: '가족 행사',
  },
];

export interface SessionRoleFixture {
  id: string;
  name: string;
  category: string;
  sort_order: number;
}

export const SESSION_ROLES_FIXTURE: SessionRoleFixture[] = [
  { id: '41', name: '메인 건반', category: 'INSTRUMENT', sort_order: 1 },
  { id: '42', name: '드럼', category: 'INSTRUMENT', sort_order: 2 },
  { id: '43', name: '베이스', category: 'INSTRUMENT', sort_order: 3 },
  { id: '44', name: '인도', category: 'LEAD', sort_order: 4 },
];
