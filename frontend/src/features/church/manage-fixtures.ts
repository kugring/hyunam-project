export type ManageUser = {
  id: string;
  name: string;
  nickname: string;
  email: string;
  phone: string;
  position: { name: string; authority_level: number };
  orgs: string[];
  deleted_at: string | null;
};

export type ManagePosition = {
  id: string;
  /** 서버가 쓰는 이름. 화면 이름과 별개이고 만든 뒤에는 바꾸지 않는다. */
  code: string;
  name: string;
  authority_level: number;
  display_order: number;
};

export type ManagePermission = {
  id: string;
  user_name: string;
  permission_code: string;
  /** PermissionScopeType */
  scope: 'GLOBAL' | 'TEAM' | 'PRAISE' | 'CHOIR' | 'DEPARTMENT' | 'OTHER' | 'RESOURCE';
  granted_by: string;
};

export type ManageContentRow = {
  id: string;
  title: string;
  status_label: string;
  updated_at: string;
};

export type ManageOrgRow = {
  id: string;
  name: string;
  /** Department.category 또는 Other 표시용 */
  category: 'AGENCY' | 'CHURCH_SCHOOL' | 'MISSION' | 'OTHER' | 'OTHER_ORG';
  member_count: number;
};

export type ManageAuditRow = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
};

export const MANAGE_ORG_CATEGORY_LABEL: Record<ManageOrgRow['category'], string> = {
  AGENCY: '기관',
  CHURCH_SCHOOL: '교회학교',
  MISSION: '선교',
  OTHER: '기타',
  OTHER_ORG: '기타 조직',
};

export const MANAGE_USERS: ManageUser[] = [
  {
    id: '41',
    name: '김현암',
    nickname: '현암',
    email: 'pastor@hyunam.example',
    phone: '010-1000-0001',
    position: { name: '담임목사', authority_level: 100 },
    orgs: ['남선교회'],
    deleted_at: null,
  },
  {
    id: '42',
    name: '이은혜',
    nickname: '은혜',
    email: 'edu@hyunam.example',
    phone: '010-1000-0002',
    position: { name: '교육목사', authority_level: 80 },
    orgs: ['초등부'],
    deleted_at: null,
  },
  {
    id: '43',
    name: '박보관',
    nickname: '보관',
    email: 'archive@hyunam.example',
    phone: '010-1000-0003',
    position: { name: '성도', authority_level: 10 },
    orgs: [],
    deleted_at: '2026-07-01T10:00:00+09:00',
  },
];

/** 코드·레벨은 `prisma/seed-data.json`의 실제 시드와 맞춘다. 어긋나면 화면이 거짓말한다. */
export const MANAGE_POSITIONS: ManagePosition[] = [
  { id: '1', code: 'SENIOR_PASTOR', name: '담임목사', authority_level: 100, display_order: 10 },
  { id: '2', code: 'PASTOR', name: '목사', authority_level: 90, display_order: 20 },
  { id: '3', code: 'EVANGELIST', name: '전도사', authority_level: 80, display_order: 30 },
  { id: '4', code: 'ELDER', name: '장로', authority_level: 70, display_order: 40 },
  { id: '5', code: 'KWONSA', name: '권사', authority_level: 60, display_order: 50 },
];

export const MANAGE_PERMISSIONS: ManagePermission[] = [
  {
    id: 'g1',
    user_name: '이은혜',
    permission_code: 'MEDIA_MANAGE',
    scope: 'GLOBAL',
    granted_by: '김현암',
  },
  {
    id: 'g2',
    user_name: '정미디어',
    permission_code: 'MEDIA_MANAGE',
    scope: 'RESOURCE',
    granted_by: '이은혜',
  },
];

export const MANAGE_NOTICES: ManageContentRow[] = [
  { id: '201', title: '주일 예배 안내', status_label: '게시', updated_at: '2026-08-03T09:00:00+09:00' },
  { id: '202', title: '청년부 모임', status_label: '게시', updated_at: '2026-08-02T18:00:00+09:00' },
];

export const MANAGE_COMMUNITY: ManageContentRow[] = [
  { id: '301', title: '새가족 환영 모임 후기', status_label: '게시', updated_at: '2026-08-04T21:00:00+09:00' },
  { id: '302', title: '찬양팀 연습 일정 문의', status_label: '게시', updated_at: '2026-08-01T14:30:00+09:00' },
];

export const MANAGE_BULLETINS: ManageContentRow[] = [
  { id: '401', title: '2026년 8월 3일 주보', status_label: '게시', updated_at: '2026-08-03T08:00:00+09:00' },
  { id: '402', title: '2026년 7월 27일 주보', status_label: '게시', updated_at: '2026-07-27T08:00:00+09:00' },
];

export const MANAGE_MEDIA: ManageContentRow[] = [
  { id: '501', title: '말씀을 듣는 삶', status_label: '설교', updated_at: '2026-08-03T12:00:00+09:00' },
  { id: '601', title: '여름 특별집회 1일차', status_label: '특별집회', updated_at: '2026-07-15T21:00:00+09:00' },
];

export const MANAGE_RESOURCES: ManageContentRow[] = [
  { id: '701', title: '새가족 안내서', status_label: '게시', updated_at: '2026-06-01T09:00:00+09:00' },
  { id: '702', title: '여름 성경학교 신청서', status_label: '게시', updated_at: '2026-07-20T09:00:00+09:00' },
];

export const MANAGE_GALLERIES: ManageContentRow[] = [
  { id: '801', title: '부활절 예배', status_label: '게시', updated_at: '2026-04-05T18:00:00+09:00' },
  { id: '802', title: '청년부 수련회', status_label: '게시', updated_at: '2026-05-17T18:00:00+09:00' },
];

export const MANAGE_DEPARTMENTS: ManageOrgRow[] = [
  { id: '901', name: '남선교회', category: 'AGENCY', member_count: 28 },
  { id: '903', name: '초등부', category: 'CHURCH_SCHOOL', member_count: 14 },
];

export const MANAGE_OTHERS: ManageOrgRow[] = [
  { id: '911', name: '독서 모임', category: 'OTHER_ORG', member_count: 3 },
  { id: '912', name: '등산 동호회', category: 'OTHER_ORG', member_count: 2 },
];

export const MANAGE_AUDIT: ManageAuditRow[] = [
  {
    id: 'a1',
    at: '2026-08-05T11:20:00+09:00',
    actor: '김현암',
    action: 'USER_RESTORE',
    target: 'User 44',
  },
  {
    id: 'a2',
    at: '2026-08-04T16:10:00+09:00',
    actor: '이은혜',
    action: 'NOTICE_PUBLISH',
    target: 'Notice 201',
  },
  {
    id: 'a3',
    at: '2026-08-03T09:40:00+09:00',
    actor: '김현암',
    action: 'PERMISSION_GRANT',
    target: 'Grant g2',
  },
];

export function findManageUser(id: string | undefined) {
  return MANAGE_USERS.find((u) => u.id === id);
}
