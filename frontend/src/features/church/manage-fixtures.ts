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

/**
 * PermissionScopeType. openapi `CreatePermissionGrantBodyDto.scope_type`과 같아야 한다.
 *
 * 여기 있던 `PRAISE`·`CHOIR`는 W-01에서 폐기한 용어다 — 찬양팀·성가대를 통합하면서
 * scope는 `WORSHIP` 하나로 바뀌었다. fixture만 보는 화면은 이런 죽은 값을 몇 달씩
 * 데리고 다닌다.
 */
export type ManagePermissionScope =
  | 'GLOBAL'
  | 'TEAM'
  | 'WORSHIP'
  | 'DEPARTMENT'
  | 'OTHER'
  | 'RESOURCE';

export type ManageContentRow = {
  id: string;
  title: string;
  status_label: string;
  updated_at: string;
};

export type ManageOrgRow = {
  id: string;
  name: string;
  /** Department.category. Other에는 없어서 표시용 OTHER_ORG를 쓴다. */
  category: 'AGENCY' | 'CHURCH_SCHOOL' | 'MISSION' | 'OTHER' | 'OTHER_ORG';
  description: string | null;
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

/**
 * 위임 fixture. `PermissionGrantDto`와 같은 모양이라 실 서버로 바꿔도 화면이 그대로다.
 *
 * 이름이 아니라 `user_id`를 든다 — 서버가 그렇게 준다. 화면이 이름을 보여주려면
 * 사용자 목록과 맞춰야 하고, fixture가 이름을 미리 들고 있으면 그 단계가 있는지
 * 없는지 화면만 봐서는 알 수 없다.
 */
export const MANAGE_GRANTS = [
  {
    id: 'g1',
    grantee_user_id: '42',
    permission_code: 'MEDIA_MANAGE',
    scope_type: 'GLOBAL' as const,
    scope_id: null,
    can_delegate: true,
    grant_source: 'MANUAL',
    granted_by_user_id: '41',
    reason: '미디어팀 총괄',
  },
  {
    id: 'g2',
    grantee_user_id: '43',
    permission_code: 'MEDIA_MANAGE',
    scope_type: 'RESOURCE' as const,
    scope_id: '301',
    can_delegate: false,
    grant_source: 'MANUAL',
    granted_by_user_id: '42',
    reason: null,
  },
];

/*
 * 콘텐츠 fixture는 각 Dto와 같은 모양이다.
 *
 * 전에는 여섯이 `ManageContentRow{title, status_label, updated_at}` 하나를 공유했는데
 * **셋 다 API에 없는 필드였다.** `NoticeDto`에는 갱신 시각이 없고 '게시' 같은 상태도
 * 없다(있는 건 `is_pinned`다). fixture가 API보다 먼저 만들어져 표시용 필드를 지어낸
 * 자리라, 실 서버에 붙는 순간 열 셋 중 둘이 빈다.
 */
export const MANAGE_NOTICE_FIXTURES = [
  { id: '201', title: '주일 예배 안내', content: '오전 11시 본당', is_pinned: true },
  { id: '202', title: '청년부 모임', content: '토요일 오후 7시', is_pinned: false },
];

export const MANAGE_COMMUNITY_FIXTURES = [
  { id: '301', title: '새가족 환영 모임 후기', content: '반가웠습니다.', author_user_id: '42' },
  { id: '302', title: '찬양팀 연습 일정 문의', content: '이번 주 연습 시간이 궁금합니다.', author_user_id: '43' },
];

export const MANAGE_BULLETIN_FIXTURES = [
  { id: '401', title: '2026년 8월 3일 주보', service_date: '2026-08-03', file_id: '9001' },
  { id: '402', title: '2026년 7월 27일 주보', service_date: '2026-07-27', file_id: '9002' },
];

export const MANAGE_MEDIA_FIXTURES = [
  {
    id: '501',
    media_type: 'SERMON' as const,
    title: '말씀을 듣는 삶',
    service_date: '2026-08-03',
    source_type: 'YOUTUBE_LINK' as const,
    external_url: 'https://www.youtube.com/watch?v=example1',
    file_id: null,
    description: null,
  },
  {
    id: '601',
    media_type: 'SPECIAL_EVENT' as const,
    title: '여름 특별집회 1일차',
    service_date: '2026-07-15',
    source_type: 'YOUTUBE_LINK' as const,
    external_url: 'https://www.youtube.com/watch?v=example2',
    file_id: null,
    description: '강사 김은혜 목사',
  },
];

/*
 * `member_count`가 빠졌다. `DepartmentDto`·`OtherDto` 어디에도 없는 값이고, 세려면
 * 조직마다 구성원 목록을 따로 불러야 한다(N+1). fixture에만 있는 숫자는 실 서버에
 * 붙는 순간 사라지므로 표에서 구성원 수 열도 함께 뺐다.
 */
export const MANAGE_DEPARTMENTS: ManageOrgRow[] = [
  { id: '901', name: '남선교회', category: 'AGENCY', description: '남성 성도 교제·봉사' },
  { id: '903', name: '초등부', category: 'CHURCH_SCHOOL', description: '초등학생 예배·양육' },
];

export const MANAGE_OTHERS: ManageOrgRow[] = [
  { id: '911', name: '독서 모임', category: 'OTHER_ORG', description: '매월 첫째 주 토요일' },
  { id: '912', name: '등산 동호회', category: 'OTHER_ORG', description: null },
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
