import type { ApiSuccess, ListData } from '@/lib/api/envelope';

/** fixture 응답에 붙이는 공통 meta */
export function fixtureMeta(requestId = 'fixture'): ApiSuccess<never>['meta'] {
  return { request_id: requestId };
}

export function fixtureOk<T>(data: T, requestId?: string): ApiSuccess<T> {
  return { data, meta: fixtureMeta(requestId) };
}

export function fixtureList<T>(
  items: T[],
  limit = 20,
  requestId?: string,
): ApiSuccess<ListData<T>> {
  return fixtureOk(
    {
      items,
      page_info: {
        has_next: false,
        next_cursor: null,
        limit,
      },
    },
    requestId,
  );
}

/** 공지 목록 fixture — OpenAPI Notice 형태를 느슨히 맞춤(P6에서 정밀화) */
export type NoticeFixture = {
  id: string;
  title: string;
  summary: string;
  published_at: string;
};

export const NOTICE_FIXTURES: NoticeFixture[] = [
  {
    id: '101',
    title: '주일 예배 안내',
    summary: '이번 주 예배 시간과 주차 안내입니다.',
    published_at: '2026-08-03T09:00:00+09:00',
  },
  {
    id: '102',
    title: '청년부 모임',
    summary: '토요일 저녁 청년부 모임을 엽니다.',
    published_at: '2026-08-02T18:00:00+09:00',
  },
];

/** /auth/me 요약 fixture — permissions는 AuthMePermissionDto 형태 */
export type AuthMePermissionFixture = {
  permission_code: string;
  scope_type: string;
  scope_id: string | null;
  can_delegate: boolean;
};

export type AuthMeFixture = {
  id: string;
  name: string;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  position_name: string;
  position_level: number;
  permissions: AuthMePermissionFixture[];
};

export const AUTH_ME_FIXTURE: AuthMeFixture = {
  id: '41',
  name: '임재혁',
  nickname: '재혁',
  email: 'demo@hyunam.local',
  phone: '01012345678',
  position_name: '성도',
  position_level: 10,
  // fixture에서도 ORG_MANAGE를 명시해 fail-closed 판정이 정상 경로로 동작하게 한다.
  permissions: [
    {
      permission_code: 'ORG_MANAGE',
      scope_type: 'GLOBAL',
      scope_id: null,
      can_delegate: false,
    },
  ],
};

/** 주문 목록 fixture — 상태 enum은 문서 계약(WAITING 등)만 */
export type OrderFixture = {
  id: string;
  call_name: string;
  status: 'WAITING' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
  payment_method: 'POINT' | 'CASH';
  total_amount: string;
  created_at: string;
};

export const ORDER_FIXTURES: OrderFixture[] = [
  {
    id: '501',
    call_name: '임재혁',
    status: 'WAITING',
    payment_method: 'POINT',
    total_amount: '4500',
    created_at: '2026-08-06T14:00:00+09:00',
  },
  {
    id: '502',
    call_name: '김민서',
    status: 'COMPLETED',
    payment_method: 'CASH',
    total_amount: '5000',
    created_at: '2026-08-06T13:40:00+09:00',
  },
];

export {
  archiveSongFixture,
  createSongFixture,
  getSongFixture,
  listSongFixtures,
  listSongTagFixtures,
  patchSongFixture,
  resetSongFixtures,
  restoreSongFixture,
  type CreateSongFixtureBody,
  type PatchSongFixtureBody,
  type SongFixture,
  type SongListStatus,
} from '@/lib/api/fixtures/songs';
export {
  forceNextSetlistReorderConflict,
  resetSetlistFixtures,
  listPraiseSetlistFixtures,
  getPraiseSetlistFixture,
  createPraiseSetlistFixture,
  patchPraiseSetlistFixture,
  archivePraiseSetlistFixture,
  restorePraiseSetlistFixture,
  addPraiseSetlistItemFixture,
  reorderPraiseSetlistItemsFixture,
  patchPraiseSetlistItemFixture,
  archivePraiseSetlistItemFixture,
  restorePraiseSetlistItemFixture,
  listChoirSetlistFixtures,
  getChoirSetlistFixture,
  createChoirSetlistFixture,
  patchChoirSetlistFixture,
  archiveChoirSetlistFixture,
  restoreChoirSetlistFixture,
  addChoirSetlistPieceFixture,
  reorderChoirSetlistPiecesFixture,
  patchChoirSetlistPieceFixture,
  archiveChoirSetlistPieceFixture,
  restoreChoirSetlistPieceFixture,
  type PraiseSetlistFixture,
  type PraiseSetlistItemFixture,
  type ChoirSetlistFixture,
  type ChoirSetlistPieceFixture,
} from '@/lib/api/fixtures/setlists';
