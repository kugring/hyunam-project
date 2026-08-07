export type WorshipOrg = {
  id: string;
  name: string;
  kind: 'PRAISE' | 'CHOIR';
  description: string;
  member_count: number;
  next_service: string;
};

export type WorshipSetlist = {
  id: string;
  org_id: string;
  title: string;
  service_date: string;
  status: 'DRAFT' | 'CONFIRMED';
  item_count: number;
};

export type WorshipSetlistItem = {
  id: string;
  title: string;
  key_label: string;
  sort_order: number;
};

export type WorshipLineup = {
  id: string;
  org_id: string;
  title: string;
  service_date: string;
  status: 'DRAFT' | 'CONFIRMED';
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
    status: 'CONFIRMED',
    item_count: 5,
  },
  {
    id: 's2',
    org_id: 'p1',
    title: '8월 17일 초안',
    service_date: '2026-08-17',
    status: 'DRAFT',
    item_count: 3,
  },
  {
    id: 's3',
    org_id: 'c1',
    title: '8월 10일 성가',
    service_date: '2026-08-10',
    status: 'CONFIRMED',
    item_count: 2,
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
  },
  {
    id: 'l2',
    org_id: 'p1',
    title: '8월 17일 편성',
    service_date: '2026-08-17',
    status: 'DRAFT',
  },
  {
    id: 'l3',
    org_id: 'c1',
    title: '8월 10일 성부 편성',
    service_date: '2026-08-10',
    status: 'DRAFT',
  },
];

export const PRAISE_ASSIGNMENTS: WorshipAssignment[] = [
  { id: 'a1', person: '박찬양', part: '인도' },
  { id: 'a2', person: '김기타', part: '기타' },
  { id: 'a3', person: '이키보드', part: '키보드' },
  { id: 'a4', person: '최드럼', part: '드럼' },
];

export const CHOIR_ASSIGNMENTS: WorshipAssignment[] = [
  { id: 'ca1', person: '안소프라노', part: 'Soprano' },
  { id: 'ca2', person: '윤알토', part: 'Alto' },
  { id: 'ca3', person: '장테너', part: 'Tenor' },
  { id: 'ca4', person: '한베이스', part: 'Bass' },
  { id: 'ca5', person: '오지휘', part: '지휘' },
];

export const PRAISE_MEMBERS: WorshipMember[] = [
  { id: 'm1', name: '박찬양', role: '리더', is_leader: true },
  { id: 'm2', name: '김기타', role: '기타', is_leader: false },
  { id: 'm3', name: '이키보드', role: '키보드', is_leader: false },
];

export const CHOIR_MEMBERS: WorshipMember[] = [
  { id: 'cm1', name: '오지휘', role: '지휘', is_leader: true },
  { id: 'cm2', name: '안소프라노', role: 'Soprano', is_leader: false },
  { id: 'cm3', name: '윤알토', role: 'Alto', is_leader: false },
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

export function formatServiceDate(date: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00+09:00`));
}
