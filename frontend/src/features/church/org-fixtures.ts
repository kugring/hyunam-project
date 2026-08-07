export type DepartmentCategory = 'AGENCY' | 'CHURCH_SCHOOL' | 'MISSION' | 'OTHER';

export type ChurchDepartment = {
  id: string;
  name: string;
  category: DepartmentCategory;
  description: string;
  contact: string;
  leader_name: string;
  member_count: number;
};

/** Other — Prisma Other. leader_name·members는 display-only. */
export type Other = {
  id: string;
  name: string;
  description: string;
  /** display-only */
  leader_name: string;
  /** display-only */
  members: { name: string; role: string; is_leader: boolean }[];
};

export const DEPARTMENT_CATEGORY_LABEL: Record<DepartmentCategory, string> = {
  AGENCY: '기관',
  CHURCH_SCHOOL: '교회학교',
  MISSION: '선교',
  OTHER: '기타',
};

export const DEPARTMENTS: ChurchDepartment[] = [
  {
    id: '901',
    name: '남선교회',
    category: 'AGENCY',
    description: '성도 교제와 봉사·선교를 섬기는 남선교회입니다.',
    contact: 'office@hyunam.example',
    leader_name: '김봉사',
    member_count: 28,
  },
  {
    id: '902',
    name: '여선교회',
    category: 'AGENCY',
    description: '돌봄과 구제, 선교 후원을 감당하는 여선교회입니다.',
    contact: 'women@hyunam.example',
    leader_name: '이섬김',
    member_count: 36,
  },
  {
    id: '903',
    name: '초등부',
    category: 'CHURCH_SCHOOL',
    description: '초등학생의 말씀 교육과 예배를 담당합니다.',
    contact: 'kids@hyunam.example',
    leader_name: '박교육',
    member_count: 14,
  },
  {
    id: '904',
    name: '청년선교팀',
    category: 'MISSION',
    description: '단기 선교와 지역 섬김을 준비하는 팀입니다.',
    contact: 'mission@hyunam.example',
    leader_name: '최선교',
    member_count: 12,
  },
  {
    id: '905',
    name: '미디어팀',
    category: 'OTHER',
    description: '예배 중계·촬영·편집을 섬깁니다.',
    contact: 'media@hyunam.example',
    leader_name: '정미디어',
    member_count: 9,
  },
];

export const OTHERS: Other[] = [
  {
    id: '911',
    name: '독서 모임',
    description: '신앙 서적을 함께 읽고 나누는 소모임입니다.',
    leader_name: '한책갈피',
    members: [
      { name: '한책갈피', role: '모임장', is_leader: true },
      { name: '오기록', role: '서기', is_leader: false },
      { name: '유나눔', role: '회원', is_leader: false },
    ],
  },
  {
    id: '912',
    name: '등산 동호회',
    description: '월 1회 산행으로 교제하는 동호회입니다.',
    leader_name: '강산행',
    members: [
      { name: '강산행', role: '회장', is_leader: true },
      { name: '송트레일', role: '회원', is_leader: false },
    ],
  },
];

export function findDepartment(id: string | undefined) {
  return DEPARTMENTS.find((d) => d.id === id);
}

export function findOther(id: string | undefined) {
  return OTHERS.find((o) => o.id === id);
}
