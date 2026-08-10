/** Notice — Prisma Notice. `author`·`attachment_name`은 표시용. */
/*
 * `NoticeDto`·`CommunityPostDto`와 같은 이름을 쓴다.
 *
 * 전에는 `author`였는데 서버는 `author_name`을 준다 — 공개 방문자가 `GET /users`(직책
 * 레벨 100)를 못 부르기 때문에 백엔드가 이름을 조인해 함께 싣도록 바꿨다.
 * `attachment_name`은 어느 DTO에도 없어 뺐다.
 */
export type Notice = {
  id: string;
  title: string;
  content: string;
  author_name: string;
  created_at: string;
  is_pinned: boolean;
};

/** CommunityPost — Prisma CommunityPost. */
export type CommunityPost = {
  id: string;
  title: string;
  content: string;
  author_name: string;
  created_at: string;
};

export type Bulletin = {
  id: string;
  title: string;
  service_date: string;
  /** display-only */
  page_count: number;
};

/**
 * ChurchMedia — `ChurchMediaDto`와 같은 모양.
 *
 * `preacher`는 `preacher_name`이 됐다. 내부 사역자면 서버가 '김현암 목사'처럼 직책까지
 * 붙여 주고, 초청 강사면 적어 둔 이름 그대로다. 설교자를 아직 모르면 `null`이다.
 *
 * `duration_label`은 뺐다 — DB에도 없고 영상 길이는 유튜브가 안다.
 */
export type ChurchMedia = {
  id: string;
  media_type: 'SERMON' | 'SPECIAL_EVENT';
  title: string;
  description: string | null;
  service_date: string;
  source_type: 'YOUTUBE_LINK' | 'FILE';
  external_url: string | null;
  file_id: string | null;
  preacher_user_id: string | null;
  preacher_name: string | null;
};

/**
 * ResourceFile — `ResourceFileDto`와 같은 모양.
 *
 * `file_name`은 "display-only"로 적혀 있었지만 실제로는 다운로드 링크의 `download`
 * 속성이 쓰고 있었다 — 서버가 안 주면 파일이 ID 이름으로 저장된다. `FileObject`를
 * 조인해 이름·크기를 함께 내려주도록 백엔드를 고쳤다.
 */
export type ResourceFile = {
  id: string;
  title: string;
  category: string | null;
  description: string | null;
  created_at: string;
  file_name: string;
  /** 바이트. BIGINT라 10진 문자열이다. */
  file_size: string;
  /** File 테이블 id. 다운로드는 권한 확인 API `/files/{file_id}/download`가 스트리밍한다. */
  file_id: string;
};

/** Gallery — Prisma Gallery. event_date·photo_count·cover_src는 display-only. */
/**
 * Gallery — `GallerySummaryDto`와 같은 모양.
 *
 * `event_date` 한 칸이었는데 **기간**이 됐다. 수련회처럼 여러 날에 걸치는 앨범이 있고
 * 둘 다 비어도 된다 — 언제 찍었는지 모르는 옛 사진도 올릴 수 있어야 한다.
 *
 * `photo_count`는 서버가 `_count`로 함께 준다(보관한 사진은 세지 않는다).
 */
export type Gallery = {
  id: string;
  title: string;
  description: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  photo_count: number;
  /** display-only — 정적 에셋. 실 서버에서는 cover_photo_id로 대체된다. */
  cover_src?: string;
};

/** 홈 섹션별 이미지 — 한국 교회 분위기 생성/스톡 혼합 */
export const HOME_IMAGES = {
  hero: '/church/hero.png',
  welcomeBg: '/church/welcome-bg.png',
  sermon: '/church/sermon.png',
  worship: '/church/worship.png',
  location: '/church/location.png',
} as const;

export type ChurchPerson = {
  name: string;
  role: string;
  /** 소개 people 페이지 역할 그룹 라벨 */
  group: string;
};

export const ABOUT_INTRO = {
  title: '현암교회를 소개합니다',
  lead: '말씀과 예배, 공동체와 선교로 이웃과 함께하는 교회입니다.',
  body: '현암교회는 예수 그리스도의 복음을 전하고, 성도가 함께 성장하는 공동체를 지향합니다. 주일 예배와 소그룹, 교육·선교 사역을 통해 지역과 다음 세대를 섬깁니다.',
};

/** 홈 표어·성구 (히어로 배치, 모델 없음) */
export const ABOUT_MOTTO = {
  label: '2026년 표어',
  title: '말씀으로 길을 밝히는 교회',
  verse_ref: '시편 119:105',
  verse: '주의 말씀은 내 발에 등이요 내 길에 빛이니이다',
} as const;

/** 홈 바로가기 — 화면목록 경로만. 새가족등록은 자료실 안내 링크 */
export const HOME_QUICK_LINKS = [
  { to: '/church/about', label: '교회소개' },
  { to: '/church/resources', label: '새가족등록' },
  { to: '/church/bulletins', label: '금주의 주보' },
  { to: '/church/about/services', label: '예배안내' },
  { to: '/church/about/location', label: '오시는 길' },
] as const;

export const ABOUT_PASTOR = {
  name: '김현암 목사',
  title: '담임목사',
  greeting:
    '주님의 사랑으로 여러분을 환영합니다. 말씀 위에 세워진 신앙과 따뜻한 공동체로 함께 걸어가길 소망합니다.',
  bio: '신학을 공부한 뒤 목회 현장에서 교육·선교·예배 사역을 섬겨 왔습니다. 현재 현암교회에서 말씀과 돌봄의 목회를 감당하고 있습니다.',
};

export const ABOUT_SERVICES = [
  { name: '주일 1부 예배', time: '주일 오전 9:00', place: '본당' },
  { name: '주일 2부 예배', time: '주일 오전 11:00', place: '본당' },
  { name: '수요 기도회', time: '수요일 저녁 7:30', place: '본당' },
  { name: '금요 찬양', time: '금요일 저녁 8:00', place: '예배실' },
] as const;

/** 홈 예배 패널용 다음세대 시간표 (정적 UI, 모델 없음) */
export const ABOUT_NEXT_GEN_SERVICES = [
  { name: '유아·유치부 예배', time: '주일 오전 9:00', place: '교육관' },
  { name: '초등부 예배', time: '주일 오전 9:00', place: '교육관' },
  { name: '중·고등부 예배', time: '주일 오전 11:00', place: '교육관' },
  { name: '대학·청년부 예배', time: '주일 오후 2:00', place: '비전홀' },
] as const;

export const ABOUT_PEOPLE: ChurchPerson[] = [
  { name: '김현암', role: '담임목사', group: '교역자' },
  { name: '이은혜', role: '교육목사', group: '교역자' },
  { name: '조민서', role: '찬양인도', group: '섬김' },
  { name: '홍지훈', role: '사무장', group: '섬김' },
];

export const ABOUT_LOCATION = {
  address: '서울특별시 예시구 현암로 12',
  transport: '지하철 예시역 2번 출구에서 도보 5분',
  parking: '교회 주차장 이용 가능(주일 한정)',
  map_note: '지도 연동은 P7에서 API·외부 지도로 연결합니다. 현재는 안내 문구만 제공합니다.',
};

export const NOTICE_POSTS: Notice[] = [
  {
    id: '201',
    title: '주일 예배 안내',
    content:
      '주일 1부·2부 예배는 평소와 같이 드립니다. 주차장 입구 안내를 확인해 주세요. 어린이부 예배는 별도 공간에서 진행됩니다.',
    author_name: '교회사무실',
    created_at: '2026-08-03T09:00:00+09:00',
    is_pinned: true,
  },
  {
    id: '202',
    title: '청년부 모임',
    content:
      '토요 저녁 7시에 청년부 모임이 있습니다. 새가족도 환영합니다. 문의는 청년부 리더에게 남겨 주세요.',
    author_name: '청년부',
    created_at: '2026-08-02T18:00:00+09:00',
    is_pinned: false,
  },
  {
    id: '203',
    title: '여름 성경학교 모집',
    content: '8월 중순 초등부 여름 성경학교를 엽니다. 신청서는 자료실에서도 받을 수 있습니다.',
    author_name: '교육부',
    created_at: '2026-07-28T10:00:00+09:00',
    is_pinned: false,
  },
];

export const COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: '301',
    title: '새가족 환영 모임 후기',
    content: '따뜻한 환대와 함께하는 식사가 인상 깊었습니다. 다음에 오실 분들도 부담 없이 오세요.',
    author_name: '이수진',
    created_at: '2026-08-04T21:00:00+09:00',
  },
  {
    id: '302',
    title: '찬양팀 연습 일정 문의',
    content: '예배팀 연습이 목요일인지 금요일인지 알려주시면 감사하겠습니다.',
    author_name: '정민호',
    created_at: '2026-08-01T14:30:00+09:00',
  },
];

export const BULLETINS: Bulletin[] = [
  { id: '401', title: '2026년 8월 3일 주보', service_date: '2026-08-03', page_count: 4 },
  { id: '402', title: '2026년 7월 27일 주보', service_date: '2026-07-27', page_count: 4 },
  { id: '403', title: '2026년 7월 20일 주보', service_date: '2026-07-20', page_count: 6 },
];

export const MEDIA_ITEMS: ChurchMedia[] = [
  {
    id: '501',
    media_type: 'SERMON',
    title: '말씀을 듣는 삶',
    source_type: 'YOUTUBE_LINK' as const,
    external_url: null,
    file_id: null,
    preacher_user_id: null,
    preacher_name: '김현암 목사',
    service_date: '2026-08-03',
    description: '주일 오전 예배 설교입니다.',
  },
  {
    id: '502',
    media_type: 'SERMON',
    title: '함께 걷는 공동체',
    source_type: 'YOUTUBE_LINK' as const,
    external_url: null,
    file_id: null,
    preacher_user_id: null,
    preacher_name: '이은혜 목사',
    service_date: '2026-07-27',
    description: '공동체의 돌봄과 섬김에 관한 말씀입니다.',
  },
  {
    id: '601',
    media_type: 'SPECIAL_EVENT',
    title: '여름 특별집회 1일차',
    source_type: 'YOUTUBE_LINK' as const,
    external_url: null,
    file_id: null,
    preacher_user_id: null,
    preacher_name: '초청 강사',
    service_date: '2026-07-15',
    description: '여름 특별집회 첫째 날 영상입니다.',
  },
  {
    id: '602',
    media_type: 'SPECIAL_EVENT',
    title: '여름 특별집회 2일차',
    source_type: 'YOUTUBE_LINK' as const,
    external_url: null,
    file_id: null,
    preacher_user_id: null,
    preacher_name: '초청 강사',
    service_date: '2026-07-16',
    description: '여름 특별집회 둘째 날 영상입니다.',
  },
];

export const RESOURCES: ResourceFile[] = [
  {
    id: '701',
    title: '새가족 안내서',
    category: '안내',
    description: '교회 생활과 예배 안내를 담은 자료입니다.',
    file_name: 'newcomer-guide.pdf',
    file_size: '284160',
    file_id: '801',
    created_at: '2026-06-01T09:00:00+09:00',
  },
  {
    id: '702',
    title: '여름 성경학교 신청서',
    category: '교육',
    description: '초등부 여름 성경학교 신청 양식입니다.',
    file_name: 'vbs-form.pdf',
    file_size: '96256',
    file_id: '802',
    created_at: '2026-07-20T09:00:00+09:00',
  },
];

export const GALLERIES: Gallery[] = [
  {
    id: '801',
    title: '부활절 예배',
    event_start_date: '2026-04-05',
    event_end_date: null,
    photo_count: 24,
    description: '부활절 연합 예배 사진입니다.',
    cover_src: '/church/gallery-1.png',
  },
  {
    id: '802',
    title: '청년부 수련회',
    event_start_date: '2026-05-17',
    event_end_date: null,
    photo_count: 48,
    description: '청년부 봄 수련회 앨범입니다.',
    cover_src: '/church/gallery-2.png',
  },
];

export const GALLERY_PHOTOS = [
  { id: 'p1', caption: '예배 전 준비' },
  { id: 'p2', caption: '찬양' },
  { id: 'p3', caption: '설교' },
  { id: 'p4', caption: '교제' },
  { id: 'p5', caption: '단체 사진' },
  { id: 'p6', caption: '마무리' },
] as const;

/** 목록 미리보기용 — DB 필드 아님 */
export function teaser(text: string, max = 48) {
  const t = text.trim();
  return t.length <= max ? t : `${t.slice(0, max)}…`;
}

export function findNotice(id: string | undefined) {
  return NOTICE_POSTS.find((p) => p.id === id);
}

export function findCommunityPost(id: string | undefined) {
  return COMMUNITY_POSTS.find((p) => p.id === id);
}

export function findPost(posts: Notice[] | CommunityPost[], id: string | undefined) {
  return posts.find((p) => p.id === id);
}

export function findBulletin(id: string | undefined) {
  return BULLETINS.find((b) => b.id === id);
}

export function findMedia(id: string | undefined, mediaType?: ChurchMedia['media_type']) {
  return MEDIA_ITEMS.find((m) => m.id === id && (mediaType ? m.media_type === mediaType : true));
}

export function findResource(id: string | undefined) {
  return RESOURCES.find((r) => r.id === id);
}

export function findGallery(id: string | undefined) {
  return GALLERIES.find((g) => g.id === id);
}

export function formatChurchDate(iso: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(iso));
}

/**
 * 행사 기간을 한 줄로.
 *
 * 하루면 날짜 하나, 여러 날이면 `~`로 잇는다. 없으면 빈 문자열이라 호출부가
 * `filter`로 걸러 낼 수 있다 — "날짜 미정"이라고 적으면 없는 정보가 자리를 차지한다.
 */
export function formatEventPeriod(start: string | null, end: string | null): string {
  if (start === null) return '';
  const from = formatChurchDate(`${start}T00:00:00+09:00`);
  if (end === null || end === start) return from;
  return `${from} ~ ${formatChurchDate(`${end}T00:00:00+09:00`)}`;
}
