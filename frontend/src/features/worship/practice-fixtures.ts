/** PracticeItemVersionDto.version_source 와 동일 */
export type PracticeVersionSource =
  | 'SETLIST_SNAPSHOT'
  | 'PREVIOUS_PRACTICE'
  | 'SETLIST_SYNC'
  | 'MANUAL_EDIT';

/** fixture 전용 악보 페이지 — 실 API는 FileObject + GET /files/:id/download */
export type PracticeScorePage = {
  page_number: number;
  image_url: string;
};

/**
 * PracticeItemVersionDto 필드 + fixture 미리보기.
 * 악보 원본은 source_file_id → FileObject. 주석(PracticeAnnotation)은 이 버전·페이지에 귀속.
 */
export type PracticeVersionFixture = {
  id: string;
  version_number: number;
  version_source: PracticeVersionSource;
  source_file_id: string | null;
  title_snapshot: string;
  artist_snapshot: string | null;
  sort_order: number;
  performance_key: string | null;
  tempo_note: string | null;
  repeat_note: string | null;
  item_note: string | null;
  /** image/* 페이지 미리보기. PDF는 score_mime_type=application/pdf + download URL */
  score_mime_type: string | null;
  score_pages: PracticeScorePage[];
};

export type PracticeSongItem = {
  id: string;
  praise_setlist_item_id: string | null;
  choir_setlist_piece_id: string | null;
  current_version_id: string | null;
  current_version: PracticeVersionFixture | null;
  has_source_change: boolean;
  missing_from_setlist: boolean;
  newly_added: boolean;
  versions: PracticeVersionFixture[];
};

export type PracticeParticipant = {
  id: string;
  name: string;
  presence: 'online' | 'away';
};

export type PracticeRoomFixture = {
  id: string;
  title: string;
  org_kind: 'PRAISE' | 'CHOIR';
  org_name: string;
  status: 'OPEN' | 'CLOSED';
  songs: PracticeSongItem[];
  participants: PracticeParticipant[];
};

const SCORE = '/fixtures/practice-scores';

function version( partial: PracticeVersionFixture): PracticeVersionFixture {
  return partial;
}

export const PRACTICE_ROOMS: Record<string, PracticeRoomFixture> = {
  pr1: {
    id: 'pr1',
    title: '8월 10일 주일 연습',
    org_kind: 'PRAISE',
    org_name: '주일 찬양팀',
    status: 'OPEN',
    songs: [
      {
        id: 'ps1',
        praise_setlist_item_id: '11',
        choir_setlist_piece_id: null,
        current_version_id: 'v3',
        has_source_change: true,
        missing_from_setlist: false,
        newly_added: false,
        current_version: version({
          id: 'v3',
          version_number: 3,
          version_source: 'MANUAL_EDIT',
          source_file_id: '101',
          title_snapshot: '주 보시기에',
          artist_snapshot: '현암워십',
          sort_order: 1,
          performance_key: 'G',
          tempo_note: '♩=72',
          repeat_note: '후렴 2회',
          item_note: '인트로 4마디 후 입장',
          score_mime_type: 'image/svg+xml',
          score_pages: [
            { page_number: 1, image_url: `${SCORE}/ju-bosigie-p1.svg` },
            { page_number: 2, image_url: `${SCORE}/ju-bosigie-p2.svg` },
          ],
        }),
        versions: [
          version({
            id: 'v3',
            version_number: 3,
            version_source: 'MANUAL_EDIT',
            source_file_id: '101',
            title_snapshot: '주 보시기에',
            artist_snapshot: '현암워십',
            sort_order: 1,
            performance_key: 'G',
            tempo_note: '♩=72',
            repeat_note: '후렴 2회',
            item_note: '인트로 4마디 후 입장',
            score_mime_type: 'image/svg+xml',
            score_pages: [
              { page_number: 1, image_url: `${SCORE}/ju-bosigie-p1.svg` },
              { page_number: 2, image_url: `${SCORE}/ju-bosigie-p2.svg` },
            ],
          }),
          version({
            id: 'v2',
            version_number: 2,
            version_source: 'SETLIST_SYNC',
            source_file_id: '101',
            title_snapshot: '주 보시기에',
            artist_snapshot: '현암워십',
            sort_order: 1,
            performance_key: 'G',
            tempo_note: '♩=72',
            repeat_note: null,
            item_note: null,
            score_mime_type: 'image/svg+xml',
            score_pages: [
              { page_number: 1, image_url: `${SCORE}/ju-bosigie-p1.svg` },
              { page_number: 2, image_url: `${SCORE}/ju-bosigie-p2.svg` },
            ],
          }),
          version({
            id: 'v1',
            version_number: 1,
            version_source: 'SETLIST_SNAPSHOT',
            source_file_id: '101',
            title_snapshot: '주 보시기에',
            artist_snapshot: '현암워십',
            sort_order: 1,
            performance_key: 'G',
            tempo_note: null,
            repeat_note: null,
            item_note: null,
            score_mime_type: 'image/svg+xml',
            score_pages: [
              { page_number: 1, image_url: `${SCORE}/ju-bosigie-p1.svg` },
              { page_number: 2, image_url: `${SCORE}/ju-bosigie-p2.svg` },
            ],
          }),
        ],
      },
      {
        id: 'ps2',
        praise_setlist_item_id: '12',
        choir_setlist_piece_id: null,
        current_version_id: 'v12',
        has_source_change: false,
        missing_from_setlist: false,
        newly_added: false,
        current_version: version({
          id: 'v12',
          version_number: 1,
          version_source: 'SETLIST_SNAPSHOT',
          source_file_id: '102',
          title_snapshot: '은혜로만',
          artist_snapshot: null,
          sort_order: 2,
          performance_key: 'D',
          tempo_note: '♩=68',
          repeat_note: null,
          item_note: null,
          score_mime_type: 'image/svg+xml',
          score_pages: [{ page_number: 1, image_url: `${SCORE}/eunhyeroman-p1.svg` }],
        }),
        versions: [
          version({
            id: 'v12',
            version_number: 1,
            version_source: 'SETLIST_SNAPSHOT',
            source_file_id: '102',
            title_snapshot: '은혜로만',
            artist_snapshot: null,
            sort_order: 2,
            performance_key: 'D',
            tempo_note: '♩=68',
            repeat_note: null,
            item_note: null,
            score_mime_type: 'image/svg+xml',
            score_pages: [{ page_number: 1, image_url: `${SCORE}/eunhyeroman-p1.svg` }],
          }),
        ],
      },
      {
        id: 'ps3',
        praise_setlist_item_id: '13',
        choir_setlist_piece_id: null,
        current_version_id: 'v13',
        has_source_change: false,
        missing_from_setlist: false,
        newly_added: true,
        current_version: version({
          id: 'v13',
          version_number: 1,
          version_source: 'SETLIST_SNAPSHOT',
          source_file_id: null,
          title_snapshot: '살아계신 주',
          artist_snapshot: null,
          sort_order: 3,
          performance_key: 'A',
          tempo_note: '♩=80',
          repeat_note: '브릿지 후 후렴',
          item_note: '악보 미첨부 — 연습 전 업로드',
          score_mime_type: null,
          score_pages: [],
        }),
        versions: [
          version({
            id: 'v13',
            version_number: 1,
            version_source: 'SETLIST_SNAPSHOT',
            source_file_id: null,
            title_snapshot: '살아계신 주',
            artist_snapshot: null,
            sort_order: 3,
            performance_key: 'A',
            tempo_note: '♩=80',
            repeat_note: '브릿지 후 후렴',
            item_note: '악보 미첨부 — 연습 전 업로드',
            score_mime_type: null,
            score_pages: [],
          }),
        ],
      },
      {
        id: 'ps4',
        praise_setlist_item_id: '14',
        choir_setlist_piece_id: null,
        current_version_id: 'v22',
        has_source_change: false,
        missing_from_setlist: true,
        newly_added: false,
        current_version: version({
          id: 'v22',
          version_number: 2,
          version_source: 'MANUAL_EDIT',
          source_file_id: '104',
          title_snapshot: '나의 맘 받으소서',
          artist_snapshot: null,
          sort_order: 4,
          performance_key: 'C',
          tempo_note: '♩=76',
          repeat_note: null,
          item_note: '콘티에서 빠졌지만 연습 유지',
          score_mime_type: 'image/svg+xml',
          score_pages: [{ page_number: 1, image_url: `${SCORE}/mam-bateusoseo-p1.svg` }],
        }),
        versions: [
          version({
            id: 'v22',
            version_number: 2,
            version_source: 'MANUAL_EDIT',
            source_file_id: '104',
            title_snapshot: '나의 맘 받으소서',
            artist_snapshot: null,
            sort_order: 4,
            performance_key: 'C',
            tempo_note: '♩=76',
            repeat_note: null,
            item_note: '콘티에서 빠졌지만 연습 유지',
            score_mime_type: 'image/svg+xml',
            score_pages: [{ page_number: 1, image_url: `${SCORE}/mam-bateusoseo-p1.svg` }],
          }),
          version({
            id: 'v21',
            version_number: 1,
            version_source: 'SETLIST_SNAPSHOT',
            source_file_id: '104',
            title_snapshot: '나의 맘 받으소서',
            artist_snapshot: null,
            sort_order: 4,
            performance_key: 'C',
            tempo_note: null,
            repeat_note: null,
            item_note: null,
            score_mime_type: 'image/svg+xml',
            score_pages: [{ page_number: 1, image_url: `${SCORE}/mam-bateusoseo-p1.svg` }],
          }),
        ],
      },
    ],
    participants: [
      { id: 'u1', name: '서민재', presence: 'online' },
      { id: 'u2', name: '한지유', presence: 'online' },
      { id: 'u3', name: '정하늘', presence: 'away' },
    ],
  },
  pr2: {
    id: 'pr2',
    title: '8월 10일 성가 연습',
    org_kind: 'CHOIR',
    org_name: '주일 성가대',
    status: 'OPEN',
    songs: [
      {
        id: 'cs1',
        praise_setlist_item_id: null,
        choir_setlist_piece_id: '21',
        current_version_id: 'cv2',
        has_source_change: false,
        missing_from_setlist: false,
        newly_added: false,
        current_version: version({
          id: 'cv2',
          version_number: 2,
          version_source: 'MANUAL_EDIT',
          source_file_id: '201',
          title_snapshot: '주 보시기에',
          artist_snapshot: '현암워십',
          sort_order: 1,
          performance_key: 'F',
          tempo_note: '♩=70',
          repeat_note: null,
          item_note: 'SATB',
          score_mime_type: 'image/svg+xml',
          score_pages: [
            { page_number: 1, image_url: `${SCORE}/ju-bosigie-p1.svg` },
            { page_number: 2, image_url: `${SCORE}/ju-bosigie-p2.svg` },
          ],
        }),
        versions: [
          version({
            id: 'cv2',
            version_number: 2,
            version_source: 'MANUAL_EDIT',
            source_file_id: '201',
            title_snapshot: '주 보시기에',
            artist_snapshot: '현암워십',
            sort_order: 1,
            performance_key: 'F',
            tempo_note: '♩=70',
            repeat_note: null,
            item_note: 'SATB',
            score_mime_type: 'image/svg+xml',
            score_pages: [
              { page_number: 1, image_url: `${SCORE}/ju-bosigie-p1.svg` },
              { page_number: 2, image_url: `${SCORE}/ju-bosigie-p2.svg` },
            ],
          }),
          version({
            id: 'cv1',
            version_number: 1,
            version_source: 'SETLIST_SNAPSHOT',
            source_file_id: '201',
            title_snapshot: '주 보시기에',
            artist_snapshot: '현암워십',
            sort_order: 1,
            performance_key: 'F',
            tempo_note: null,
            repeat_note: null,
            item_note: null,
            score_mime_type: 'image/svg+xml',
            score_pages: [
              { page_number: 1, image_url: `${SCORE}/ju-bosigie-p1.svg` },
              { page_number: 2, image_url: `${SCORE}/ju-bosigie-p2.svg` },
            ],
          }),
        ],
      },
      {
        id: 'cs2',
        praise_setlist_item_id: null,
        choir_setlist_piece_id: '22',
        current_version_id: 'cv12',
        has_source_change: true,
        missing_from_setlist: false,
        newly_added: false,
        current_version: version({
          id: 'cv12',
          version_number: 1,
          version_source: 'SETLIST_SNAPSHOT',
          source_file_id: '202',
          title_snapshot: '은혜로만',
          artist_snapshot: null,
          sort_order: 2,
          performance_key: 'Eb',
          tempo_note: '♩=66',
          repeat_note: null,
          item_note: null,
          score_mime_type: 'image/svg+xml',
          score_pages: [{ page_number: 1, image_url: `${SCORE}/eunhyeroman-p1.svg` }],
        }),
        versions: [
          version({
            id: 'cv12',
            version_number: 1,
            version_source: 'SETLIST_SNAPSHOT',
            source_file_id: '202',
            title_snapshot: '은혜로만',
            artist_snapshot: null,
            sort_order: 2,
            performance_key: 'Eb',
            tempo_note: '♩=66',
            repeat_note: null,
            item_note: null,
            score_mime_type: 'image/svg+xml',
            score_pages: [{ page_number: 1, image_url: `${SCORE}/eunhyeroman-p1.svg` }],
          }),
        ],
      },
    ],
    participants: [
      { id: 'cu1', name: '최은혜', presence: 'online' },
      { id: 'cu2', name: '윤서아', presence: 'online' },
    ],
  },
};

export function findPracticeRoom(id: string | undefined) {
  if (!id) return undefined;
  return PRACTICE_ROOMS[id];
}
