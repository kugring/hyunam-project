export type WorshipOrg = {
  id: string;
  name: string;
  kind: 'PRAISE' | 'CHOIR';
  description: string;
  member_count: number;
  next_service: string;
};

/** Setlist에는 status가 없다. status는 Lineup만 가진다. */
export type WorshipSetlist = {
  id: string;
  org_id: string;
  title: string;
  service_date: string;
  /** PraiseSetlistDto.theme — 목록·홈 표시용(상세와 동일 필드) */
  theme: string | null;
  scripture_reference: string | null;
  leader_note: string | null;
};

export type WorshipSetlistItem = {
  id: string;
  title: string;
  key_label: string;
  sort_order: number;
};

/** LineupDto: status·note·service_date. 담당은 assignments. */
export type WorshipLineup = {
  id: string;
  org_id: string;
  title: string;
  service_date: string;
  status: 'DRAFT' | 'CONFIRMED';
  note: string | null;
};

export type WorshipAssignment = {
  id: string;
  person: string;
  part: string;
};

export type WorshipMember = {
  id: string;
  name: string;
  role: string;
  is_leader: boolean;
};

export type WorshipSong = {
  id: string;
  title: string;
  artist: string;
  default_key: string;
};

/** 찬양 편성에서 흔히 쓰는 파트 순서 — 미배정 표시용(서버 enum 아님) */
export const EXPECTED_PRAISE_PARTS = ['인도', '보컬', '기타', '키보드', '베이스', '드럼'] as const;

/** 성가 편성 voice_part 표시 순서 */
export const EXPECTED_CHOIR_PARTS = ['지휘', '반주', '소프라노', '알토', '테너', '베이스'] as const;

export const PRAISES: WorshipOrg[] = [
  {
    id: 'p1',
    name: '주일 찬양팀',
    kind: 'PRAISE',
    description: '주일 예배 찬양을 섬기는 팀입니다.',
    member_count: 12,
    next_service: '2026-08-10',
  },
  {
    id: 'p2',
    name: '청년 찬양팀',
    kind: 'PRAISE',
    description: '청년부 예배 찬양팀입니다.',
    member_count: 8,
    next_service: '2026-08-09',
  },
];

export const CHOIRS: WorshipOrg[] = [
  {
    id: 'c1',
    name: '주일 성가대',
    kind: 'CHOIR',
    description: '주일 예배 성가대를 섬깁니다.',
    member_count: 24,
    next_service: '2026-08-10',
  },
];

export const SETLISTS: WorshipSetlist[] = [
  {
    id: 's1',
    org_id: 'p1',
    title: '8월 10일 주일 콘티',
    service_date: '2026-08-10',
    theme: '다시 서는 예배',
    scripture_reference: '시편 95:1-7',
    leader_note: '오프닝은 느리게, 마지막 곡은 키 반음 올려 마무리.',
  },
  {
    id: 's2',
    org_id: 'p1',
    title: '8월 17일 초안',
    service_date: '2026-08-17',
    theme: '은혜의 자리',
    scripture_reference: '에베소서 2:8-10',
    leader_note: null,
  },
  {
    id: 's3',
    org_id: 'c1',
    title: '8월 10일 성가',
    service_date: '2026-08-10',
    theme: null,
    scripture_reference: null,
    leader_note: '헌금 성가 후 바로 기도로 연결.',
  },
];

export const SETLIST_ITEMS: WorshipSetlistItem[] = [
  { id: 'i1', title: '주 보시기에', key_label: 'G', sort_order: 1 },
  { id: 'i2', title: '은혜로만', key_label: 'A', sort_order: 2 },
  { id: 'i3', title: '살아계신 주', key_label: 'D', sort_order: 3 },
  { id: 'i4', title: '나의 맘 받으소서', key_label: 'E', sort_order: 4 },
  { id: 'i5', title: '주께로', key_label: 'C', sort_order: 5 },
];

export const LINEUPS: WorshipLineup[] = [
  {
    id: 'l1',
    org_id: 'p1',
    title: '8월 10일 편성',
    service_date: '2026-08-10',
    status: 'CONFIRMED',
    note: '리허설 09:20 · 무선 마이크 2개 준비.',
  },
  {
    id: 'l2',
    org_id: 'p1',
    title: '8월 17일 편성',
    service_date: '2026-08-17',
    status: 'DRAFT',
    note: '베이스·보컬 배정 미정. 확정 전 확인 필요.',
  },
  {
    id: 'l3',
    org_id: 'c1',
    title: '8월 10일 성부 편성',
    service_date: '2026-08-10',
    status: 'DRAFT',
    note: '반주 배정은 연습 후 확정.',
  },
];

/** 이름과 파트가 대응되지 않는 일반 한국 이름 */
export const PRAISE_ASSIGNMENTS: WorshipAssignment[] = [
  { id: 'a1', person: '서하은', part: '인도' },
  { id: 'a2', person: '강도윤', part: '기타' },
  { id: 'a3', person: '문지아', part: '키보드' },
  { id: 'a4', person: '한승우', part: '드럼' },
];

export const CHOIR_ASSIGNMENTS: WorshipAssignment[] = [
  { id: 'ca1', person: '정예린', part: '소프라노' },
  { id: 'ca2', person: '김나래', part: '알토' },
  { id: 'ca3', person: '오세준', part: '테너' },
  { id: 'ca4', person: '류민호', part: '베이스' },
  { id: 'ca5', person: '신예진', part: '지휘' },
];

export const PRAISE_MEMBERS: WorshipMember[] = [
  { id: 'm1', name: '서하은', role: '리더', is_leader: true },
  { id: 'm2', name: '강도윤', role: '기타', is_leader: false },
  { id: 'm3', name: '문지아', role: '키보드', is_leader: false },
  { id: 'm4', name: '배소연', role: '보컬', is_leader: false },
  { id: 'm5', name: '윤태호', role: '베이스', is_leader: false },
];

export const CHOIR_MEMBERS: WorshipMember[] = [
  { id: 'cm1', name: '신예진', role: '지휘', is_leader: true },
  { id: 'cm2', name: '정예린', role: '소프라노', is_leader: false },
  { id: 'cm3', name: '김나래', role: '알토', is_leader: false },
  { id: 'cm4', name: '오세준', role: '테너', is_leader: false },
];

export const SONGS: WorshipSong[] = [
  { id: 'song1', title: '주 보시기에', artist: '현암워십', default_key: 'G' },
  { id: 'song2', title: '은혜로만', artist: '현암워십', default_key: 'A' },
  { id: 'song3', title: '살아계신 주', artist: '현암워십', default_key: 'D' },
];

export function findPraise(id: string | undefined) {
  return PRAISES.find((o) => o.id === id);
}

export function findChoir(id: string | undefined) {
  return CHOIRS.find((o) => o.id === id);
}

export function findSetlist(id: string | undefined) {
  return SETLISTS.find((s) => s.id === id);
}

export function findLineup(id: string | undefined) {
  return LINEUPS.find((l) => l.id === id);
}

export function setlistsFor(orgId: string) {
  return SETLISTS.filter((s) => s.org_id === orgId);
}

export function lineupsFor(orgId: string) {
  return LINEUPS.filter((l) => l.org_id === orgId);
}

/** 같은 팀·예배일의 콘티 (목록 필드만 — 곡 수는 상세에서) */
export function setlistForOrgDate(orgId: string, serviceDate: string) {
  return SETLISTS.find((s) => s.org_id === orgId && s.service_date === serviceDate) ?? null;
}

export function formatServiceDate(date: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00+09:00`));
}

/** 파트 순서대로 묶고, 기대 파트 중 미배정을 계산한다. */
export function groupAssignmentsByPart(
  assignments: WorshipAssignment[],
  expectedParts: readonly string[],
) {
  const byPart = new Map<string, WorshipAssignment[]>();
  for (const row of assignments) {
    const list = byPart.get(row.part) ?? [];
    list.push(row);
    byPart.set(row.part, list);
  }
  const groups: { part: string; rows: WorshipAssignment[] }[] = [];
  for (const part of expectedParts) {
    const rows = byPart.get(part);
    if (rows?.length) groups.push({ part, rows });
  }
  for (const [part, rows] of byPart) {
    if (!expectedParts.includes(part)) groups.push({ part, rows });
  }
  const unassigned = expectedParts.filter((part) => !byPart.has(part));
  return { groups, unassigned };
}
