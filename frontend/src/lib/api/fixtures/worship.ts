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
