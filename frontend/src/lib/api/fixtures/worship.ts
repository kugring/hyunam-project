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
        // user_id는 WORSHIP_TEAM_MEMBERS_FIXTURE와 같은 값이어야 한다.
        // 어긋나면 배정 select가 명단에서 그 사람을 못 찾아 '미정'으로 보인다.
        user_id: '22',
        user_name: '김현우',
        note: null,
        availability_status: null,
        availability_note: null,
      },
      {
        id: '112',
        session_role_id: '42',
        session_role_name: '드럼',
        user_id: '23',
        user_name: '박지혜',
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
  /** 지금 열려 있는 연습방. 없으면 인도자가 열 수 있다 */
  open_practice_room_id: string | null;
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
  open_practice_room_id: '301',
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
    user_id: '23',
    user_name: '박지혜',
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

export interface WorshipTeamMemberFixture {
  id: string;
  user_id: string;
  user_name: string | null;
  default_session_role: string | null;
  is_leader: boolean;
}

/**
 * `user_id: 41`은 AUTH_ME_FIXTURE와 같은 사람이고 인도자다.
 * 인도자 전용 화면(콘티 편집·팀 설정)이 fixture만으로도 열려야 한다.
 */
export const WORSHIP_TEAM_MEMBERS_FIXTURE: Record<string, WorshipTeamMemberFixture[]> = {
  '31': [
    { id: '141', user_id: '41', user_name: '임재혁', default_session_role: '인도', is_leader: true },
    {
      id: '142',
      user_id: '22',
      user_name: '김현우',
      default_session_role: '메인 건반',
      is_leader: false,
    },
    { id: '143', user_id: '23', user_name: '박지혜', default_session_role: '드럼', is_leader: false },
    { id: '144', user_id: '24', user_name: '최민석', default_session_role: null, is_leader: false },
  ],
  '32': [
    { id: '151', user_id: '25', user_name: '정수민', default_session_role: '인도', is_leader: true },
  ],
};

export interface SetListTemplateFixture {
  id: string;
  title: string;
  note: string | null;
}

export const SETLIST_TEMPLATES_FIXTURE: Record<string, SetListTemplateFixture[]> = {
  '31': [
    { id: '91', title: '새가족 환영 주일 기본', note: '3곡 + 환영 멘트' },
    { id: '92', title: '성찬 주일 기본', note: null },
  ],
  '32': [],
};

export interface SongListItemFixture {
  id: string;
  primary_title: string;
  matched_alias: string | null;
  primary_artist: string | null;
  tags: string[];
}

export interface SongDetailFixture {
  id: string;
  primary_title: string;
  note: string | null;
  aliases: Array<{ id: string; title: string }>;
  tags: Array<{ id: string; name: string; kind: 'GENRE' | 'MOOD' | 'USE' }>;
  renditions: Array<{
    id: string;
    artist: string | null;
    original_key: string | null;
    duration_seconds: number | null;
    youtube_url: string | null;
    source_note: string | null;
    is_primary: boolean;
    scores: Array<{ id: string; file_id: string; key: string | null; page_count: number | null }>;
    parts: Array<{ id: string; code: string; label: string | null; sort_order: number }>;
  }>;
}

export interface SongUsageFixture {
  praise_id: string;
  praise_title: string;
  scheduled_at: string;
  theme: string | null;
  scripture_reference: string | null;
  performance_key: string | null;
}

export const SONGS_FIXTURE: SongListItemFixture[] = [
  {
    id: '82',
    primary_title: '약할 때 강함되시네',
    matched_alias: null,
    primary_artist: '어노인팅',
    tags: ['CCM', '위로', '기도'],
  },
  {
    id: '81',
    primary_title: '주 은혜임을',
    matched_alias: null,
    primary_artist: '마커스워십',
    tags: ['모던워십', '감사'],
  },
  {
    id: '83',
    primary_title: '나 무엇과도 주님을 바꾸지 않으리',
    matched_alias: null,
    primary_artist: '제이어스',
    tags: ['CCM', '결단'],
  },
];

/** 같은 악보에 제목이 둘인 곡. 출처본마다 키가 다르다. */
export const SONG_DETAIL_FIXTURE: SongDetailFixture = {
  id: '82',
  primary_title: '약할 때 강함되시네',
  note: null,
  aliases: [{ id: '141', title: '주 나의 모든 것' }],
  tags: [
    { id: '151', name: 'CCM', kind: 'GENRE' },
    { id: '152', name: '위로', kind: 'MOOD' },
    { id: '153', name: '기도', kind: 'USE' },
  ],
  renditions: [
    {
      id: '171',
      artist: '어노인팅',
      original_key: 'D',
      duration_seconds: 360,
      youtube_url: 'https://youtu.be/example1',
      source_note: '2019 라이브',
      is_primary: true,
      scores: [
        { id: '181', file_id: '201', key: 'D', page_count: 2 },
        { id: '182', file_id: '202', key: 'C', page_count: 2 },
      ],
      parts: [
        { id: '101', code: 'INTRO', label: null, sort_order: 1 },
        { id: '102', code: 'A', label: null, sort_order: 2 },
        { id: '103', code: 'B', label: null, sort_order: 3 },
        { id: '104', code: 'OUTRO', label: null, sort_order: 4 },
      ],
    },
    {
      id: '172',
      artist: '마커스워십',
      original_key: 'E',
      duration_seconds: 312,
      youtube_url: 'https://youtu.be/example2',
      source_note: null,
      is_primary: false,
      scores: [{ id: '183', file_id: '203', key: 'E', page_count: 3 }],
      parts: [
        { id: '105', code: 'INTRO', label: null, sort_order: 1 },
        { id: '106', code: 'A', label: null, sort_order: 2 },
        { id: '107', code: 'BRIDGE', label: null, sort_order: 3 },
      ],
    },
  ],
};

export const SONG_USAGES_FIXTURE: SongUsageFixture[] = [
  {
    praise_id: '51',
    praise_title: '주일 3부',
    scheduled_at: '2026-08-09T02:00:00.000Z',
    theme: '은혜',
    scripture_reference: '롬 5:8',
    performance_key: 'D',
  },
  {
    praise_id: '50',
    praise_title: '주일 3부',
    scheduled_at: '2026-06-14T02:00:00.000Z',
    theme: '위로',
    scripture_reference: '시 23:4',
    performance_key: 'C',
  },
];

export interface PracticeRoomItemFixture {
  id: string;
  cue_id: string;
  current_version_id: string | null;
  title_snapshot: string;
  artist_snapshot: string | null;
  sort_order: number;
  performance_key: string | null;
  item_note: string | null;
  source_file_id: string | null;
}

export interface PracticeRoomFixture {
  id: string;
  set_list_id: string;
  status: 'OPEN' | 'CLOSED' | 'ARCHIVED';
  opened_at: string;
  closed_at: string | null;
  items: PracticeRoomItemFixture[];
}

export const PRACTICE_ROOM_FIXTURE: PracticeRoomFixture = {
  id: '301',
  set_list_id: '71',
  status: 'OPEN',
  opened_at: '2026-08-07T11:00:00.000Z',
  closed_at: null,
  items: [
    {
      id: '311',
      cue_id: '61',
      current_version_id: '321',
      title_snapshot: '주 은혜임을',
      artist_snapshot: '마커스워십',
      sort_order: 1,
      performance_key: 'D',
      item_note: null,
      source_file_id: '201',
    },
    {
      id: '312',
      cue_id: '62',
      current_version_id: '322',
      title_snapshot: '약할 때 강함되시네',
      artist_snapshot: '어노인팅',
      sort_order: 2,
      performance_key: 'D',
      item_note: null,
      // 악보가 아직 없는 곡. 빈 상태를 화면이 감당해야 한다.
      source_file_id: null,
    },
    {
      id: '313',
      cue_id: '66',
      current_version_id: '323',
      title_snapshot: '나 무엇과도 주님을 바꾸지 않으리',
      artist_snapshot: '제이어스',
      sort_order: 3,
      performance_key: 'G',
      item_note: null,
      source_file_id: '203',
    },
  ],
};

export interface PracticeCommentFixture {
  id: string;
  practice_room_item_id: string;
  author_user_id: string;
  author_name: string | null;
  content: string;
  created_at: string;
}

/** 연습방 곡별 나눔. 키는 `PracticeRoomItem.id`다. */
export const PRACTICE_COMMENTS_FIXTURE: Record<string, PracticeCommentFixture[]> = {
  '311': [
    {
      id: '601',
      practice_room_item_id: '311',
      author_user_id: '22',
      author_name: '김현우',
      content: 'B파트 2회차부터 드럼 들어가는 거 맞죠?',
      created_at: '2026-08-07T11:10:00.000Z',
    },
    {
      id: '602',
      practice_room_item_id: '311',
      author_user_id: '41',
      author_name: '임재혁',
      content: '네. 1회차는 건반만 갑니다.',
      created_at: '2026-08-07T11:12:00.000Z',
    },
  ],
};

export interface MyAssignmentFixture {
  praise_id: string;
  worship_team_id: string;
  worship_team_name: string;
  title: string;
  scheduled_at: string;
  theme: string | null;
  scripture_reference: string | null;
  set_list_id: string | null;
  cue_count: number;
  lineup_status: 'DRAFT' | 'CONFIRMED' | null;
  unassigned_count: number;
  my_roles: string[];
  warning_slots: Array<{
    session_role_name: string;
    user_id: string | null;
    user_name: string | null;
    availability_status: 'AVAILABLE' | 'UNAVAILABLE' | 'MAYBE' | null;
    availability_note: string | null;
  }>;
}

/** 홈이 한 번에 받는 할 일. 서버 집계와 같은 모양이라 화면 코드가 갈리지 않는다. */
export const MY_ASSIGNMENTS_FIXTURE: MyAssignmentFixture[] = [
  {
    praise_id: '51',
    worship_team_id: '31',
    worship_team_name: '청년부 찬양팀',
    title: '주일 3부',
    scheduled_at: '2026-08-09T02:00:00.000Z',
    theme: '은혜',
    scripture_reference: '롬 5:8',
    set_list_id: '71',
    cue_count: 6,
    lineup_status: 'CONFIRMED',
    unassigned_count: 0,
    my_roles: ['인도'],
    warning_slots: [
      {
        session_role_name: '드럼',
        user_id: '23',
        user_name: '박지혜',
        availability_status: 'MAYBE',
        availability_note: '시험기간이라 늦게 도착',
      },
    ],
  },
  {
    praise_id: '52',
    worship_team_id: '31',
    worship_team_name: '청년부 찬양팀',
    title: '주일 3부',
    scheduled_at: '2026-08-16T02:00:00.000Z',
    theme: null,
    scripture_reference: null,
    set_list_id: null,
    cue_count: 0,
    lineup_status: 'DRAFT',
    unassigned_count: 2,
    my_roles: [],
    warning_slots: [],
  },
];
