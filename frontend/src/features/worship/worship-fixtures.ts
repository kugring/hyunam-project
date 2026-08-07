/**
 * Worship 페이지용 로컬 fixture.
 * 필드명은 OpenAPI DTO에 있는 것만 둔다. 목록에 없는 집계는 넣지 않는다.
 * 사람 이름은 담당 파트·악기와 대응되지 않는 일반 한국 이름을 쓴다.
 */

export type WorshipOrg = {
  id: string;
  name: string;
  kind: 'PRAISE' | 'CHOIR';
  description: string;
};

/** Setlist에는 status가 없다. status는 Lineup만 가진다. */
export type WorshipSetlist = {
  id: string;
  org_id: string;
  title: string;
  service_date: string;
  theme?: string | null;
  scripture_reference?: string | null;
  leader_note?: string | null;
};

export type WorshipSetlistItem = {
  id: string;
  title: string;
  key_label: string;
  sort_order: number;
};

/** LineupDto — title 없음. note는 리허설 메모. */
export type WorshipLineup = {
  id: string;
  org_id: string;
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

/** 찬양 편성에서 기대하는 파트 — 배정에 없으면 미배정으로 표시 */
export const EXPECTED_PRAISE_PARTS = ['인도', '기타', '키보드', '드럼'] as const;

/** 성가대 편성에서 기대하는 성부·역할 */
export const EXPECTED_CHOIR_PARTS = [
  '소프라노',
  '알토',
  '테너',
  '베이스',
  '지휘',
  '반주',
] as const;

export const PRAISES: WorshipOrg[] = [
  {
    id: 'p1',
    name: '주일 찬양팀',
    kind: 'PRAISE',
    description: '주일 예배 찬양을 섬기는 팀입니다.',
  },
  {
    id: 'p2',
    name: '청년 찬양팀',
    kind: 'PRAISE',
    description: '청년부 예배 찬양팀입니다.',
  },
];

export const CHOIRS: WorshipOrg[] = [
  {
    id: 'c1',
    name: '주일 성가대',
    kind: 'CHOIR',
    description: '주일 예배 성가대를 섬깁니다.',
  },
];

export const SETLISTS: WorshipSetlist[] = [
  {
    id: 's1',
    org_id: 'p1',
    title: '8월 10일 주일 콘티',
    service_date: '2026-08-10',
    theme: '감사로 들어가며',
    scripture_reference: '시편 100편',
    leader_note: '오프닝은 짧게',
  },
  {
    id: 's2',
    org_id: 'p1',
    title: '8월 17일 초안',
    service_date: '2026-08-17',
    theme: null,
    scripture_reference: null,
    leader_note: null,
  },
  {
    id: 's3',
    org_id: 'c1',
    title: '8월 10일 성가',
    service_date: '2026-08-10',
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
    service_date: '2026-08-10',
    status: 'CONFIRMED',
    note: '리허설 토요일 19:30 · 무대 자리 확인',
  },
  {
    id: 'l2',
    org_id: 'p1',
    service_date: '2026-08-17',
    status: 'DRAFT',
    note: '키보드·드럼 배정 필요',
  },
  {
    id: 'l3',
    org_id: 'c1',
    service_date: '2026-08-10',
    status: 'DRAFT',
    note: '반주 배정 미정',
  },
];

/** 편성별 배정. 이름과 part가 대응되지 않는 일반 이름. */
export const LINEUP_ASSIGNMENTS: Record<string, WorshipAssignment[]> = {
  l1: [
    { id: 'a1', person: '서민재', part: '인도' },
    { id: 'a2', person: '한지유', part: '기타' },
    { id: 'a3', person: '정하늘', part: '키보드' },
    { id: 'a4', person: '오세린', part: '드럼' },
  ],
  l2: [
    { id: 'a5', person: '서민재', part: '인도' },
    { id: 'a6', person: '배도윤', part: '기타' },
  ],
  l3: [
    { id: 'ca1', person: '윤서아', part: '소프라노' },
    { id: 'ca2', person: '김나윤', part: '알토' },
    { id: 'ca3', person: '이준호', part: '테너' },
    { id: 'ca4', person: '박성민', part: '베이스' },
    { id: 'ca5', person: '최은혜', part: '지휘' },
  ],
};

/** @deprecated 목록 미리보기용 — LINEUP_ASSIGNMENTS.l1과 동일 팀 기준 */
export const PRAISE_ASSIGNMENTS = LINEUP_ASSIGNMENTS.l1!;
export const CHOIR_ASSIGNMENTS = LINEUP_ASSIGNMENTS.l3!;

export const PRAISE_MEMBERS: WorshipMember[] = [
  { id: 'm1', name: '서민재', role: '리더', is_leader: true },
  { id: 'm2', name: '한지유', role: '기타', is_leader: false },
  { id: 'm3', name: '정하늘', role: '키보드', is_leader: false },
  { id: 'm4', name: '오세린', role: '드럼', is_leader: false },
  { id: 'm5', name: '배도윤', role: '기타', is_leader: false },
];

export const CHOIR_MEMBERS: WorshipMember[] = [
  { id: 'cm1', name: '최은혜', role: '지휘', is_leader: true },
  { id: 'cm2', name: '윤서아', role: '소프라노', is_leader: false },
  { id: 'cm3', name: '김나윤', role: '알토', is_leader: false },
  { id: 'cm4', name: '이준호', role: '테너', is_leader: false },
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

export function assignmentsForLineup(lineupId: string): WorshipAssignment[] {
  return LINEUP_ASSIGNMENTS[lineupId] ?? [];
}

export function setlistForOrgDate(orgId: string, serviceDate: string): WorshipSetlist | undefined {
  return SETLISTS.find((s) => s.org_id === orgId && s.service_date === serviceDate);
}

export function unassignedParts(
  assignments: WorshipAssignment[],
  expected: readonly string[],
): string[] {
  const filled = new Set(assignments.map((a) => a.part));
  return expected.filter((part) => !filled.has(part));
}

/** 해당 팀 콘티 목록에서 가장 가까운 service_date */
export function earliestSetlistDate(orgId: string): string | null {
  const dates = setlistsFor(orgId)
    .map((s) => s.service_date)
    .sort();
  return dates[0] ?? null;
}

export function lineupLabel(serviceDate: string): string {
  return `${formatServiceDate(serviceDate)} 편성`;
}

export function formatServiceDate(date: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00+09:00`));
}

export function setlistListMeta(item: WorshipSetlist): string {
  const parts = [formatServiceDate(item.service_date)];
  if (item.theme?.trim()) parts.push(item.theme.trim());
  if (item.scripture_reference?.trim()) parts.push(item.scripture_reference.trim());
  if (item.leader_note?.trim()) parts.push(`메모 ${item.leader_note.trim()}`);
  return parts.join(' · ');
}

export function lineupAssignmentCount(lineupId: string): number {
  return assignmentsForLineup(lineupId).length;
}
