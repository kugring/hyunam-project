import { ApiClientError, type ApiSuccess, type ListData } from '@/lib/api/envelope';
import type { components } from '@/lib/api/schema';

function fixtureOk<T>(data: T, requestId = 'fixture'): ApiSuccess<T> {
  return { data, meta: { request_id: requestId } };
}

export type SongFixture = components['schemas']['SongDto'];
export type CreateSongFixtureBody = components['schemas']['CreateSongBodyDto'];
export type PatchSongFixtureBody = components['schemas']['PatchSongBodyDto'];
export type SongListStatus = 'ACTIVE' | 'ARCHIVED';

const INITIAL_SONGS: SongFixture[] = [
  {
    id: '905',
    title: '주 보시기에',
    artist: '현암워십',
    default_key: 'G',
    tags: ['예배', '느린'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2026-08-10',
    setlist_use_count: 4,
  },
  {
    id: '904',
    title: '은혜로만',
    artist: '현암워십',
    default_key: 'A',
    tags: ['예배'],
    note: '인트로 짧게',
    deleted_at: null,
    last_scheduled_at: '2026-08-03',
    setlist_use_count: 2,
  },
  {
    id: '903',
    title: '살아계신 주',
    artist: '현암워십',
    default_key: 'D',
    tags: ['빠른', '클로징'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2026-07-27',
    setlist_use_count: 6,
  },
  {
    id: '902',
    title: '나의 맘 받으소서',
    artist: null,
    default_key: 'E',
    tags: ['기도'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  {
    id: '901',
    title: '주께로',
    artist: '현암워십',
    default_key: 'C',
    tags: ['예배', '빠른'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2026-06-15',
    setlist_use_count: 1,
  },
  {
    id: '900',
    title: '옛 찬양 (보관)',
    artist: '아카이브',
    default_key: 'F',
    tags: ['예배'],
    note: '더 이상 쓰지 않음',
    deleted_at: '2026-05-01T00:00:00.000Z',
    last_scheduled_at: '2025-12-01',
    setlist_use_count: 0,
  },
  {
    id: '899',
    title: '시온의 영광',
    artist: '현암워십',
    default_key: 'Bb',
    tags: ['성가'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2026-04-20',
    setlist_use_count: 3,
  },
  {
    id: '898',
    title: '주님 다시 오실 때까지',
    artist: null,
    default_key: null,
    tags: null,
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  // 아래는 서버 기본 limit(20)보다 많은 활성 곡으로 「더 보기」를 검증하기 위한 fixture다.
  {
    id: '897',
    title: '주님의 사랑',
    artist: '현암워십',
    default_key: 'G',
    tags: ['예배'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2026-03-01',
    setlist_use_count: 1,
  },
  {
    id: '896',
    title: '오소서',
    artist: '현암워십',
    default_key: 'D',
    tags: ['느린'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  {
    id: '895',
    title: '주의 이름 높이며',
    artist: null,
    default_key: 'A',
    tags: ['빠른'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2026-02-15',
    setlist_use_count: 2,
  },
  {
    id: '894',
    title: '그 사랑',
    artist: '현암워십',
    default_key: 'C',
    tags: ['예배', '느린'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  {
    id: '893',
    title: '믿음으로',
    artist: '현암워십',
    default_key: 'E',
    tags: ['기도'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2026-01-20',
    setlist_use_count: 1,
  },
  {
    id: '892',
    title: '영광의 왕',
    artist: null,
    default_key: 'F',
    tags: ['성가'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  {
    id: '891',
    title: '주의 집에',
    artist: '현암워십',
    default_key: 'Bb',
    tags: ['예배'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2025-12-28',
    setlist_use_count: 3,
  },
  {
    id: '890',
    title: '평안의 강',
    artist: '현암워십',
    default_key: 'G',
    tags: ['느린'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  {
    id: '889',
    title: '예수 이름',
    artist: null,
    default_key: 'D',
    tags: ['빠른', '클로징'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2025-11-10',
    setlist_use_count: 2,
  },
  {
    id: '888',
    title: '주의 길을',
    artist: '현암워십',
    default_key: 'A',
    tags: ['예배'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  {
    id: '887',
    title: '은혜 위에 은혜',
    artist: '현암워십',
    default_key: 'C',
    tags: ['예배'],
    note: '간주 후 반복',
    deleted_at: null,
    last_scheduled_at: '2025-10-05',
    setlist_use_count: 1,
  },
  {
    id: '886',
    title: '예배합니다',
    artist: null,
    default_key: 'E',
    tags: ['기도'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
  {
    id: '885',
    title: '주의 빛',
    artist: '현암워십',
    default_key: 'F',
    tags: ['빠른'],
    note: null,
    deleted_at: null,
    last_scheduled_at: '2025-09-14',
    setlist_use_count: 4,
  },
  {
    id: '884',
    title: '임재 안에서',
    artist: '현암워십',
    default_key: 'G',
    tags: ['느린'],
    note: null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  },
];

let songsStore: SongFixture[] = cloneSongs(INITIAL_SONGS);
let nextId = 906;

function cloneSongs(items: SongFixture[]): SongFixture[] {
  return items.map((song) => ({
    ...song,
    tags: song.tags === null ? null : [...song.tags],
  }));
}

/** 테스트·스토리용. 일반 앱 코드에서는 호출하지 않는다. */
export function resetSongFixtures(): void {
  songsStore = cloneSongs(INITIAL_SONGS);
  nextId = 906;
}

export function listSongFixtures(options: {
  q?: string;
  status?: SongListStatus;
  tag?: string | null;
  cursor?: string | null;
  limit?: number;
}): ApiSuccess<ListData<SongFixture>> {
  const limit = normalizeFixtureLimit(options.limit);
  const status = options.status ?? 'ACTIVE';
  const q = normalizeQuery(options.q);
  const tag = normalizeTag(options.tag);

  let filtered = songsStore
    .filter((song) =>
      status === 'ACTIVE' ? song.deleted_at === null : song.deleted_at !== null,
    )
    .filter((song) => {
      if (q === null) return true;
      const title = song.title.toLowerCase();
      const artist = (song.artist ?? '').toLowerCase();
      return title.includes(q) || artist.includes(q);
    })
    .filter((song) => {
      if (tag === null) return true;
      return (song.tags ?? []).includes(tag);
    })
    .sort((left, right) => compareIdDesc(left.id, right.id));

  if (options.cursor) {
    const cursorId = options.cursor;
    filtered = filtered.filter((song) => compareIdDesc(song.id, cursorId) > 0);
  }

  const page = filtered.slice(0, limit);
  const hasNext = filtered.length > limit;
  const last = page.at(-1);

  return fixtureOk(
    {
      items: cloneSongs(page),
      page_info: {
        has_next: hasNext,
        next_cursor: hasNext && last ? last.id : null,
        limit,
      },
    },
    'fixture-songs',
  );
}

export function listSongTagFixtures(): ApiSuccess<string[]> {
  const tags = new Set<string>();
  for (const song of songsStore) {
    if (song.deleted_at !== null) continue;
    for (const tag of song.tags ?? []) {
      tags.add(tag);
    }
  }
  return fixtureOk([...tags].sort((left, right) => left.localeCompare(right, 'ko')), 'fixture-song-tags');
}

export function getSongFixture(id: string): ApiSuccess<SongFixture> {
  const song = songsStore.find((item) => item.id === id && item.deleted_at === null);
  if (!song) {
    throw notFoundSong();
  }
  return fixtureOk(cloneSongs([song])[0]!, 'fixture-song');
}

export function createSongFixture(body: CreateSongFixtureBody): ApiSuccess<SongFixture> {
  const created: SongFixture = {
    id: String(nextId++),
    title: body.title,
    artist: body.artist ?? null,
    default_key: body.default_key ?? null,
    tags: normalizeTags(body.tags),
    note: body.note ?? null,
    deleted_at: null,
    last_scheduled_at: null,
    setlist_use_count: 0,
  };
  songsStore = [created, ...songsStore];
  return fixtureOk(cloneSongs([created])[0]!, 'fixture-song-create');
}

export function patchSongFixture(id: string, body: PatchSongFixtureBody): ApiSuccess<SongFixture> {
  const index = songsStore.findIndex((item) => item.id === id && item.deleted_at === null);
  if (index < 0) throw notFoundSong();
  const current = songsStore[index]!;
  const updated: SongFixture = {
    ...current,
    title: body.title ?? current.title,
    artist: body.artist !== undefined ? body.artist : current.artist,
    default_key: body.default_key !== undefined ? body.default_key : current.default_key,
    tags: body.tags !== undefined ? normalizeTags(body.tags) : current.tags,
    note: body.note !== undefined ? body.note : current.note,
  };
  songsStore = [...songsStore.slice(0, index), updated, ...songsStore.slice(index + 1)];
  return fixtureOk(cloneSongs([updated])[0]!, 'fixture-song-patch');
}

export function archiveSongFixture(id: string): ApiSuccess<{ deleted: boolean }> {
  const index = songsStore.findIndex((item) => item.id === id && item.deleted_at === null);
  if (index < 0) throw notFoundSong();
  const current = songsStore[index]!;
  songsStore = [
    ...songsStore.slice(0, index),
    { ...current, deleted_at: new Date().toISOString() },
    ...songsStore.slice(index + 1),
  ];
  return fixtureOk({ deleted: true }, 'fixture-song-archive');
}

export function restoreSongFixture(id: string): ApiSuccess<SongFixture> {
  const index = songsStore.findIndex((item) => item.id === id && item.deleted_at !== null);
  if (index < 0) throw notFoundSong();
  const current = songsStore[index]!;
  const restored: SongFixture = { ...current, deleted_at: null };
  songsStore = [...songsStore.slice(0, index), restored, ...songsStore.slice(index + 1)];
  return fixtureOk(cloneSongs([restored])[0]!, 'fixture-song-restore');
}

function normalizeFixtureLimit(raw: number | undefined): number {
  if (raw === undefined) return 20;
  if (!Number.isInteger(raw) || raw < 1 || raw > 100) return 20;
  return raw;
}

function normalizeQuery(q: string | undefined): string | null {
  if (q === undefined) return null;
  const trimmed = q.trim().toLowerCase();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizeTag(tag: string | null | undefined): string | null {
  if (tag === undefined || tag === null) return null;
  const trimmed = tag.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizeTags(tags: string[] | null | undefined): string[] | null {
  if (tags === undefined || tags === null) return null;
  const cleaned = tags.map((tag) => tag.trim()).filter((tag) => tag.length > 0);
  return cleaned.length === 0 ? null : cleaned;
}

/** 숫자 id 문자열을 desc로 비교. left가 더 크면 음수(앞쪽). */
function compareIdDesc(left: string, right: string): number {
  const leftBi = BigInt(left);
  const rightBi = BigInt(right);
  if (leftBi === rightBi) return 0;
  return leftBi > rightBi ? -1 : 1;
}

function notFoundSong(): ApiClientError {
  return new ApiClientError(404, {
    error: { code: 'NOT_FOUND', message: '곡을 찾을 수 없습니다.' },
    meta: { request_id: 'fixture-song-missing' },
  });
}
