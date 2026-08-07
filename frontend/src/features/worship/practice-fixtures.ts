export type PracticeSongItem = {
  id: string;
  title: string;
  current_version: number;
  has_source_change: boolean;
  missing_from_setlist: boolean;
  newly_added: boolean;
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
  versions: { version: number; label: string }[];
};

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
        title: '주 보시기에',
        current_version: 3,
        has_source_change: true,
        missing_from_setlist: false,
        newly_added: false,
      },
      {
        id: 'ps2',
        title: '은혜로만',
        current_version: 1,
        has_source_change: false,
        missing_from_setlist: false,
        newly_added: false,
      },
      {
        id: 'ps3',
        title: '새 곡 추가됨',
        current_version: 1,
        has_source_change: false,
        missing_from_setlist: false,
        newly_added: true,
      },
      {
        id: 'ps4',
        title: '빠진 곡 표시',
        current_version: 2,
        has_source_change: false,
        missing_from_setlist: true,
        newly_added: false,
      },
    ],
    participants: [
      { id: 'u1', name: '박찬양', presence: 'online' },
      { id: 'u2', name: '김기타', presence: 'online' },
      { id: 'u3', name: '이키보드', presence: 'away' },
    ],
    versions: [
      { version: 3, label: 'MANUAL_EDIT' },
      { version: 2, label: 'SETLIST_SYNC' },
      { version: 1, label: 'SETLIST_SNAPSHOT' },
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
        title: '주 보시기에',
        current_version: 2,
        has_source_change: false,
        missing_from_setlist: false,
        newly_added: false,
      },
      {
        id: 'cs2',
        title: '은혜로만',
        current_version: 1,
        has_source_change: true,
        missing_from_setlist: false,
        newly_added: false,
      },
    ],
    participants: [
      { id: 'cu1', name: '오지휘', presence: 'online' },
      { id: 'cu2', name: '안소프라노', presence: 'online' },
    ],
    versions: [
      { version: 2, label: 'MANUAL_EDIT' },
      { version: 1, label: 'SETLIST_SNAPSHOT' },
    ],
  },
};

export function findPracticeRoom(id: string | undefined) {
  if (!id) return undefined;
  return PRACTICE_ROOMS[id];
}
