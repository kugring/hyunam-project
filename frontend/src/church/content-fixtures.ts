export type ChurchPost = {
  id: string;
  title: string;
  summary: string;
  body: string;
  author: string;
  published_at: string;
  pinned?: boolean;
  attachment_name?: string;
};

export type ChurchBulletin = {
  id: string;
  title: string;
  service_date: string;
  page_count: number;
};

export type ChurchMediaItem = {
  id: string;
  kind: 'SERMON' | 'SPECIAL_EVENT';
  title: string;
  preacher: string;
  service_date: string;
  summary: string;
  duration_label: string;
};

export type ChurchResource = {
  id: string;
  title: string;
  category: string;
  summary: string;
  file_name: string;
  published_at: string;
};

export type ChurchGallery = {
  id: string;
  title: string;
  event_date: string;
  photo_count: number;
  summary: string;
};

export type ChurchPerson = {
  name: string;
  role: string;
};

export const ABOUT_INTRO = {
  title: '현암교회를 소개합니다',
  lead: '말씀과 예배, 공동체와 선교로 이웃과 함께하는 교회입니다.',
  body: '현암교회는 예수 그리스도의 복음을 전하고, 성도가 함께 성장하는 공동체를 지향합니다. 주일 예배와 소그룹, 교육·선교 사역을 통해 지역과 다음 세대를 섬깁니다.',
};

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

export const ABOUT_PEOPLE: ChurchPerson[] = [
  { name: '김현암', role: '담임목사' },
  { name: '이은혜', role: '교육목사' },
  { name: '박찬양', role: '찬양인도' },
  { name: '최섬김', role: '사무장' },
];

export const ABOUT_LOCATION = {
  address: '서울특별시 예시구 현암로 12',
  transport: '지하철 예시역 2번 출구에서 도보 5분',
  parking: '교회 주차장 이용 가능(주일 한정)',
  map_note: '지도 연동은 P7에서 API·외부 지도로 연결합니다. 현재는 안내 문구만 제공합니다.',
};

export const NOTICE_POSTS: ChurchPost[] = [
  {
    id: '201',
    title: '주일 예배 안내',
    summary: '이번 주 예배 시간과 주차 안내입니다.',
    body: '주일 1부·2부 예배는 평소와 같이 드립니다. 주차장 입구 안내를 확인해 주세요. 어린이부 예배는 별도 공간에서 진행됩니다.',
    author: '교회사무실',
    published_at: '2026-08-03T09:00:00+09:00',
    pinned: true,
    attachment_name: '주차안내.pdf',
  },
  {
    id: '202',
    title: '청년부 모임',
    summary: '토요일 저녁 청년부 모임을 엽니다.',
    body: '토요 저녁 7시에 청년부 모임이 있습니다. 새가족도 환영합니다. 문의는 청년부 리더에게 남겨 주세요.',
    author: '청년부',
    published_at: '2026-08-02T18:00:00+09:00',
  },
  {
    id: '203',
    title: '여름 성경학교 모집',
    summary: '초등부 여름 성경학교 신청을 받습니다.',
    body: '8월 중순 초등부 여름 성경학교를 엽니다. 신청서는 자료실에서도 받을 수 있습니다.',
    author: '교육부',
    published_at: '2026-07-28T10:00:00+09:00',
  },
];

export const COMMUNITY_POSTS: ChurchPost[] = [
  {
    id: '301',
    title: '새가족 환영 모임 후기',
    summary: '지난주 새가족 모임에 참여한 이야기입니다.',
    body: '따뜻한 환대와 함께하는 식사가 인상 깊었습니다. 다음에 오실 분들도 부담 없이 오세요.',
    author: '이수진',
    published_at: '2026-08-04T21:00:00+09:00',
  },
  {
    id: '302',
    title: '찬양팀 연습 일정 문의',
    summary: '이번 달 연습 요일을 확인하고 싶습니다.',
    body: '예배팀 연습이 목요일인지 금요일인지 알려주시면 감사하겠습니다.',
    author: '정민호',
    published_at: '2026-08-01T14:30:00+09:00',
  },
];

export const BULLETINS: ChurchBulletin[] = [
  { id: '401', title: '2026년 8월 3일 주보', service_date: '2026-08-03', page_count: 4 },
  { id: '402', title: '2026년 7월 27일 주보', service_date: '2026-07-27', page_count: 4 },
  { id: '403', title: '2026년 7월 20일 주보', service_date: '2026-07-20', page_count: 6 },
];

export const MEDIA_ITEMS: ChurchMediaItem[] = [
  {
    id: '501',
    kind: 'SERMON',
    title: '말씀을 듣는 삶',
    preacher: '김현암 목사',
    service_date: '2026-08-03',
    summary: '주일 오전 예배 설교입니다.',
    duration_label: '38분',
  },
  {
    id: '502',
    kind: 'SERMON',
    title: '함께 걷는 공동체',
    preacher: '이은혜 목사',
    service_date: '2026-07-27',
    summary: '공동체의 돌봄과 섬김에 관한 말씀입니다.',
    duration_label: '35분',
  },
  {
    id: '601',
    kind: 'SPECIAL_EVENT',
    title: '여름 특별집회 1일차',
    preacher: '초청 강사',
    service_date: '2026-07-15',
    summary: '여름 특별집회 첫째 날 영상입니다.',
    duration_label: '62분',
  },
  {
    id: '602',
    kind: 'SPECIAL_EVENT',
    title: '여름 특별집회 2일차',
    preacher: '초청 강사',
    service_date: '2026-07-16',
    summary: '여름 특별집회 둘째 날 영상입니다.',
    duration_label: '58분',
  },
];

export const RESOURCES: ChurchResource[] = [
  {
    id: '701',
    title: '새가족 안내서',
    category: '안내',
    summary: '교회 생활과 예배 안내를 담은 자료입니다.',
    file_name: 'newcomer-guide.pdf',
    published_at: '2026-06-01T09:00:00+09:00',
  },
  {
    id: '702',
    title: '여름 성경학교 신청서',
    category: '교육',
    summary: '초등부 여름 성경학교 신청 양식입니다.',
    file_name: 'vbs-form.pdf',
    published_at: '2026-07-20T09:00:00+09:00',
  },
];

export const GALLERIES: ChurchGallery[] = [
  {
    id: '801',
    title: '부활절 예배',
    event_date: '2026-04-05',
    photo_count: 24,
    summary: '부활절 연합 예배 사진입니다.',
  },
  {
    id: '802',
    title: '청년부 수련회',
    event_date: '2026-05-17',
    photo_count: 48,
    summary: '청년부 봄 수련회 앨범입니다.',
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

export function findPost(posts: ChurchPost[], id: string | undefined) {
  return posts.find((p) => p.id === id);
}

export function findBulletin(id: string | undefined) {
  return BULLETINS.find((b) => b.id === id);
}

export function findMedia(id: string | undefined, kind?: ChurchMediaItem['kind']) {
  return MEDIA_ITEMS.find((m) => m.id === id && (kind ? m.kind === kind : true));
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
