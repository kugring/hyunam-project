import { ApiClientError, type ApiSuccess, type ListData } from '@/lib/api/envelope';
import type { components } from '@/lib/api/schema';

function fixtureOk<T>(data: T, requestId = 'fixture'): ApiSuccess<T> {
  return { data, meta: { request_id: requestId } };
}

export type PraiseSetlistFixture = components['schemas']['PraiseSetlistDto'];
export type PraiseSetlistItemFixture = components['schemas']['PraiseSetlistItemDto'];
export type ChoirSetlistFixture = components['schemas']['ChoirSetlistDto'];
export type ChoirSetlistPieceFixture = components['schemas']['ChoirSetlistPieceDto'];
export type CreatePraiseSetlistBody = components['schemas']['CreatePraiseSetlistBodyDto'];
export type PatchPraiseSetlistBody = components['schemas']['PatchPraiseSetlistBodyDto'];
export type CreatePraiseSetlistItemBody = components['schemas']['CreatePraiseSetlistItemBodyDto'];
export type PatchPraiseSetlistItemBody = components['schemas']['PatchPraiseSetlistItemBodyDto'];
export type ReorderPraiseSetlistItemsBody = components['schemas']['ReorderPraiseSetlistItemsBodyDto'];
export type CreateChoirSetlistBody = components['schemas']['CreateChoirSetlistBodyDto'];
export type PatchChoirSetlistBody = components['schemas']['PatchChoirSetlistBodyDto'];
export type CreateChoirSetlistPieceBody = components['schemas']['CreateChoirSetlistPieceBodyDto'];
export type PatchChoirSetlistPieceBody = components['schemas']['PatchChoirSetlistPieceBodyDto'];
export type ReorderChoirSetlistPiecesBody = components['schemas']['ReorderChoirSetlistPiecesBodyDto'];

type StoredPraiseItem = PraiseSetlistItemFixture & { deleted_at: string | null };
type StoredChoirPiece = ChoirSetlistPieceFixture & { deleted_at: string | null };

type StoredPraise = {
  id: string;
  praise_id: string;
  service_occurrence_id: string | null;
  title: string;
  service_date: string;
  scripture_reference: string | null;
  theme: string | null;
  leader_note: string | null;
  created_by_user_id: string;
  deleted_at: string | null;
  items: StoredPraiseItem[];
};

type StoredChoir = {
  id: string;
  choir_id: string;
  service_occurrence_id: string | null;
  title: string;
  service_date: string;
  note: string | null;
  created_by_user_id: string;
  deleted_at: string | null;
  pieces: StoredChoirPiece[];
};

let nextPraiseId = 1100;
let nextItemId = 2100;
let nextChoirId = 3100;
let nextPieceId = 4100;
let forceNextReorderConflict = false;

/** 브라우저 검수용 — 다음 reorder 1회만 409를 낸다. */
export function forceNextSetlistReorderConflict() {
  forceNextReorderConflict = true;
}

function conflictError(message: string): never {
  throw new ApiClientError(409, {
    error: { code: 'WORSHIP_CONFLICT', message },
    meta: { request_id: 'fixture-conflict' },
  });
}

function notFound(message: string): never {
  throw new ApiClientError(404, {
    error: { code: 'NOT_FOUND', message },
    meta: { request_id: 'fixture-not-found' },
  });
}

function deriveDuration(items: { duration_seconds: number | null; deleted_at: string | null }[]) {
  const active = items.filter((item) => item.deleted_at == null);
  let total = 0;
  let unknown = 0;
  for (const item of active) {
    if (item.duration_seconds == null) unknown += 1;
    else total += item.duration_seconds;
  }
  return { total_duration_seconds: total, duration_unknown_count: unknown };
}

function toPraiseDetail(row: StoredPraise): PraiseSetlistFixture {
  const activeItems: PraiseSetlistItemFixture[] = row.items
    .filter((item) => item.deleted_at == null)
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item) => ({
      id: item.id,
      song_id: item.song_id,
      sort_order: item.sort_order,
      performance_key: item.performance_key,
      tempo_note: item.tempo_note,
      repeat_note: item.repeat_note,
      duration_seconds: item.duration_seconds,
      source_score_file_id: item.source_score_file_id,
    }));
  const derived = deriveDuration(row.items);
  return {
    id: row.id,
    praise_id: row.praise_id,
    service_occurrence_id: row.service_occurrence_id,
    title: row.title,
    service_date: row.service_date,
    scripture_reference: row.scripture_reference,
    theme: row.theme,
    leader_note: row.leader_note,
    created_by_user_id: row.created_by_user_id,
    total_duration_seconds: derived.total_duration_seconds,
    duration_unknown_count: derived.duration_unknown_count,
    items: activeItems,
  };
}

function toPraiseListItem(row: StoredPraise): PraiseSetlistFixture {
  return {
    id: row.id,
    praise_id: row.praise_id,
    service_occurrence_id: row.service_occurrence_id,
    title: row.title,
    service_date: row.service_date,
    scripture_reference: row.scripture_reference,
    theme: row.theme,
    leader_note: row.leader_note,
    created_by_user_id: row.created_by_user_id,
  };
}

function toChoirDetail(row: StoredChoir): ChoirSetlistFixture {
  const activePieces: ChoirSetlistPieceFixture[] = row.pieces
    .filter((piece) => piece.deleted_at == null)
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((piece) => ({
      id: piece.id,
      title: piece.title,
      sort_order: piece.sort_order,
      duration_seconds: piece.duration_seconds,
      score_file_id: piece.score_file_id,
      note: piece.note,
    }));
  const derived = deriveDuration(row.pieces);
  return {
    id: row.id,
    choir_id: row.choir_id,
    service_occurrence_id: row.service_occurrence_id,
    title: row.title,
    service_date: row.service_date,
    note: row.note,
    created_by_user_id: row.created_by_user_id,
    total_duration_seconds: derived.total_duration_seconds,
    duration_unknown_count: derived.duration_unknown_count,
    pieces: activePieces,
  };
}

function toChoirListItem(row: StoredChoir): ChoirSetlistFixture {
  return {
    id: row.id,
    choir_id: row.choir_id,
    service_occurrence_id: row.service_occurrence_id,
    title: row.title,
    service_date: row.service_date,
    note: row.note,
    created_by_user_id: row.created_by_user_id,
  };
}

const INITIAL_PRAISE: StoredPraise[] = [
  {
    id: 's1',
    praise_id: 'p1',
    service_occurrence_id: null,
    title: '8월 10일 주일 콘티',
    service_date: '2026-08-10',
    scripture_reference: '시편 100편',
    theme: '감사로 들어가며',
    leader_note: '오프닝은 짧게',
    created_by_user_id: '41',
    deleted_at: null,
    items: [
      {
        id: 'i1',
        song_id: '905',
        sort_order: 1,
        performance_key: 'G',
        tempo_note: null,
        repeat_note: null,
        duration_seconds: 270,
        source_score_file_id: null,
        deleted_at: null,
      },
      {
        id: 'i2',
        song_id: '904',
        sort_order: 2,
        performance_key: 'A',
        tempo_note: '중간',
        repeat_note: '후렴 2회',
        duration_seconds: 240,
        source_score_file_id: null,
        deleted_at: null,
      },
      {
        id: 'i3',
        song_id: '903',
        sort_order: 3,
        performance_key: 'D',
        tempo_note: null,
        repeat_note: null,
        duration_seconds: null,
        source_score_file_id: null,
        deleted_at: null,
      },
      {
        id: 'i4',
        song_id: '902',
        sort_order: 4,
        performance_key: 'E',
        tempo_note: null,
        repeat_note: null,
        duration_seconds: 300,
        source_score_file_id: null,
        deleted_at: null,
      },
      {
        id: 'i5',
        song_id: '901',
        sort_order: 5,
        performance_key: 'C',
        tempo_note: null,
        repeat_note: null,
        duration_seconds: 210,
        source_score_file_id: null,
        deleted_at: null,
      },
    ],
  },
  {
    id: 's2',
    praise_id: 'p1',
    service_occurrence_id: null,
    title: '8월 17일 초안',
    service_date: '2026-08-17',
    scripture_reference: null,
    theme: null,
    leader_note: null,
    created_by_user_id: '41',
    deleted_at: null,
    items: [
      {
        id: 'i6',
        song_id: '905',
        sort_order: 1,
        performance_key: 'G',
        tempo_note: null,
        repeat_note: null,
        duration_seconds: 250,
        source_score_file_id: null,
        deleted_at: null,
      },
      {
        id: 'i7',
        song_id: '899',
        sort_order: 2,
        performance_key: 'Bb',
        tempo_note: null,
        repeat_note: null,
        duration_seconds: null,
        source_score_file_id: null,
        deleted_at: null,
      },
      {
        id: 'i8',
        song_id: '898',
        sort_order: 3,
        performance_key: null,
        tempo_note: null,
        repeat_note: null,
        duration_seconds: null,
        source_score_file_id: null,
        deleted_at: null,
      },
    ],
  },
];

const INITIAL_CHOIR: StoredChoir[] = [
  {
    id: 's3',
    choir_id: 'c1',
    service_occurrence_id: null,
    title: '8월 10일 성가',
    service_date: '2026-08-10',
    note: '헌금 후 봉헌송',
    created_by_user_id: '41',
    deleted_at: null,
    pieces: [
      {
        id: 'cp1',
        title: '주 보시기에',
        sort_order: 1,
        duration_seconds: 320,
        score_file_id: null,
        note: 'SATB',
        deleted_at: null,
      },
      {
        id: 'cp2',
        title: '시온의 영광',
        sort_order: 2,
        duration_seconds: null,
        score_file_id: null,
        note: null,
        deleted_at: null,
      },
    ],
  },
];

let praiseStore: StoredPraise[] = structuredClone(INITIAL_PRAISE);
let choirStore: StoredChoir[] = structuredClone(INITIAL_CHOIR);

export function resetSetlistFixtures() {
  praiseStore = structuredClone(INITIAL_PRAISE);
  choirStore = structuredClone(INITIAL_CHOIR);
  nextPraiseId = 1100;
  nextItemId = 2100;
  nextChoirId = 3100;
  nextPieceId = 4100;
  forceNextReorderConflict = false;
}

function assertReorder(
  activeIds: string[],
  orderedIds: string[],
  expectedItemCount: number,
): void {
  if (forceNextReorderConflict) {
    forceNextReorderConflict = false;
    conflictError('콘티 항목 수가 바뀌었습니다. 목록을 다시 확인하세요.');
  }
  if (!Number.isInteger(expectedItemCount) || expectedItemCount < 0) {
    throw new ApiClientError(400, {
      error: { code: 'WORSHIP_INPUT_INVALID', message: 'expected_item_count가 올바르지 않습니다.' },
      meta: { request_id: 'fixture-input' },
    });
  }
  if (activeIds.length !== expectedItemCount) {
    conflictError('콘티 항목 수가 바뀌었습니다. 목록을 다시 확인하세요.');
  }
  if (orderedIds.length !== activeIds.length) {
    conflictError('콘티 항목 목록이 바뀌었습니다. 목록을 다시 확인하세요.');
  }
  if (new Set(orderedIds).size !== orderedIds.length) {
    conflictError('콘티 항목 목록이 바뀌었습니다. 목록을 다시 확인하세요.');
  }
  const active = new Set(activeIds);
  for (const id of orderedIds) {
    if (!active.has(id)) {
      conflictError('콘티 항목 목록이 바뀌었습니다. 목록을 다시 확인하세요.');
    }
  }
}

export async function listPraiseSetlistFixtures(
  praiseId: string,
  options?: { cursor?: string | null; limit?: number },
): Promise<ApiSuccess<ListData<PraiseSetlistFixture>>> {
  const limit = options?.limit ?? 20;
  const rows = praiseStore
    .filter((row) => row.praise_id === praiseId && row.deleted_at == null)
    .slice()
    .sort((a, b) => (a.service_date < b.service_date ? 1 : a.service_date > b.service_date ? -1 : 0));
  let start = 0;
  if (options?.cursor) {
    const idx = rows.findIndex((row) => row.id === options.cursor);
    start = idx >= 0 ? idx + 1 : 0;
  }
  const page = rows.slice(start, start + limit);
  const hasNext = start + limit < rows.length;
  return fixtureOk({
    items: page.map(toPraiseListItem),
    page_info: {
      has_next: hasNext,
      next_cursor: hasNext ? page[page.length - 1]?.id ?? null : null,
      limit,
    },
  });
}

export async function getPraiseSetlistFixture(id: string): Promise<ApiSuccess<PraiseSetlistFixture>> {
  const row = praiseStore.find((item) => item.id === id && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  return fixtureOk(toPraiseDetail(row));
}

export async function createPraiseSetlistFixture(
  praiseId: string,
  body: CreatePraiseSetlistBody,
): Promise<ApiSuccess<PraiseSetlistFixture>> {
  const row: StoredPraise = {
    id: String(nextPraiseId++),
    praise_id: praiseId,
    service_occurrence_id: body.service_occurrence_id ?? null,
    title: body.title,
    service_date: body.service_date,
    scripture_reference: body.scripture_reference ?? null,
    theme: body.theme ?? null,
    leader_note: body.leader_note ?? null,
    created_by_user_id: '41',
    deleted_at: null,
    items: [],
  };
  praiseStore = [row, ...praiseStore];
  return fixtureOk(toPraiseDetail(row));
}

export async function patchPraiseSetlistFixture(
  id: string,
  body: PatchPraiseSetlistBody,
): Promise<ApiSuccess<PraiseSetlistFixture>> {
  const row = praiseStore.find((item) => item.id === id && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  if (body.title !== undefined) row.title = body.title;
  if (body.service_date !== undefined) row.service_date = body.service_date;
  if (body.service_occurrence_id !== undefined) row.service_occurrence_id = body.service_occurrence_id;
  if (body.scripture_reference !== undefined) row.scripture_reference = body.scripture_reference;
  if (body.theme !== undefined) row.theme = body.theme;
  if (body.leader_note !== undefined) row.leader_note = body.leader_note;
  return fixtureOk(toPraiseDetail(row));
}

export async function archivePraiseSetlistFixture(
  id: string,
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const row = praiseStore.find((item) => item.id === id && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  row.deleted_at = new Date().toISOString();
  return fixtureOk({ deleted: true });
}

export async function restorePraiseSetlistFixture(id: string): Promise<ApiSuccess<PraiseSetlistFixture>> {
  const row = praiseStore.find((item) => item.id === id && item.deleted_at != null);
  if (!row) notFound('보관된 콘티를 찾을 수 없습니다.');
  row.deleted_at = null;
  return fixtureOk(toPraiseDetail(row));
}

export async function addPraiseSetlistItemFixture(
  setlistId: string,
  body: CreatePraiseSetlistItemBody,
): Promise<ApiSuccess<PraiseSetlistItemFixture>> {
  const row = praiseStore.find((item) => item.id === setlistId && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  const active = row.items.filter((item) => item.deleted_at == null);
  if (active.some((item) => item.sort_order === body.sort_order)) {
    conflictError('곡 순서가 겹칩니다. 목록을 다시 확인하세요.');
  }
  const item: StoredPraiseItem = {
    id: String(nextItemId++),
    song_id: body.song_id,
    sort_order: body.sort_order,
    performance_key: body.performance_key ?? null,
    tempo_note: body.tempo_note ?? null,
    repeat_note: body.repeat_note ?? null,
    duration_seconds: body.duration_seconds ?? null,
    source_score_file_id: body.source_score_file_id ?? null,
    deleted_at: null,
  };
  row.items.push(item);
  return fixtureOk({
    id: item.id,
    song_id: item.song_id,
    sort_order: item.sort_order,
    performance_key: item.performance_key,
    tempo_note: item.tempo_note,
    repeat_note: item.repeat_note,
    duration_seconds: item.duration_seconds,
    source_score_file_id: item.source_score_file_id,
  });
}

export async function reorderPraiseSetlistItemsFixture(
  setlistId: string,
  body: ReorderPraiseSetlistItemsBody,
): Promise<ApiSuccess<PraiseSetlistFixture>> {
  const row = praiseStore.find((item) => item.id === setlistId && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  const active = row.items.filter((item) => item.deleted_at == null);
  assertReorder(
    active.map((item) => item.id),
    body.ordered_ids,
    body.expected_item_count,
  );
  body.ordered_ids.forEach((id, index) => {
    const item = row.items.find((rowItem) => rowItem.id === id);
    if (item) item.sort_order = index + 1;
  });
  return fixtureOk(toPraiseDetail(row));
}

export async function patchPraiseSetlistItemFixture(
  id: string,
  body: PatchPraiseSetlistItemBody,
): Promise<ApiSuccess<PraiseSetlistItemFixture>> {
  for (const setlist of praiseStore) {
    const item = setlist.items.find((row) => row.id === id && row.deleted_at == null);
    if (!item || setlist.deleted_at != null) continue;
    if (body.song_id !== undefined) item.song_id = body.song_id;
    if (body.sort_order !== undefined) item.sort_order = body.sort_order;
    if (body.performance_key !== undefined) item.performance_key = body.performance_key;
    if (body.tempo_note !== undefined) item.tempo_note = body.tempo_note;
    if (body.repeat_note !== undefined) item.repeat_note = body.repeat_note;
    if (body.duration_seconds !== undefined) item.duration_seconds = body.duration_seconds;
    if (body.source_score_file_id !== undefined) item.source_score_file_id = body.source_score_file_id;
    return fixtureOk({
      id: item.id,
      song_id: item.song_id,
      sort_order: item.sort_order,
      performance_key: item.performance_key,
      tempo_note: item.tempo_note,
      repeat_note: item.repeat_note,
      duration_seconds: item.duration_seconds,
      source_score_file_id: item.source_score_file_id,
    });
  }
  notFound('콘티 항목을 찾을 수 없습니다.');
}

export async function archivePraiseSetlistItemFixture(
  id: string,
): Promise<ApiSuccess<{ deleted: boolean }>> {
  for (const setlist of praiseStore) {
    const item = setlist.items.find((row) => row.id === id && row.deleted_at == null);
    if (!item || setlist.deleted_at != null) continue;
    item.deleted_at = new Date().toISOString();
    return fixtureOk({ deleted: true });
  }
  notFound('콘티 항목을 찾을 수 없습니다.');
}

export async function restorePraiseSetlistItemFixture(
  id: string,
): Promise<ApiSuccess<PraiseSetlistItemFixture>> {
  for (const setlist of praiseStore) {
    const item = setlist.items.find((row) => row.id === id && row.deleted_at != null);
    if (!item) continue;
    item.deleted_at = null;
    return fixtureOk({
      id: item.id,
      song_id: item.song_id,
      sort_order: item.sort_order,
      performance_key: item.performance_key,
      tempo_note: item.tempo_note,
      repeat_note: item.repeat_note,
      duration_seconds: item.duration_seconds,
      source_score_file_id: item.source_score_file_id,
    });
  }
  notFound('보관된 콘티 항목을 찾을 수 없습니다.');
}

export async function listChoirSetlistFixtures(
  choirId: string,
  options?: { cursor?: string | null; limit?: number },
): Promise<ApiSuccess<ListData<ChoirSetlistFixture>>> {
  const limit = options?.limit ?? 20;
  const rows = choirStore
    .filter((row) => row.choir_id === choirId && row.deleted_at == null)
    .slice()
    .sort((a, b) => (a.service_date < b.service_date ? 1 : a.service_date > b.service_date ? -1 : 0));
  let start = 0;
  if (options?.cursor) {
    const idx = rows.findIndex((row) => row.id === options.cursor);
    start = idx >= 0 ? idx + 1 : 0;
  }
  const page = rows.slice(start, start + limit);
  const hasNext = start + limit < rows.length;
  return fixtureOk({
    items: page.map(toChoirListItem),
    page_info: {
      has_next: hasNext,
      next_cursor: hasNext ? page[page.length - 1]?.id ?? null : null,
      limit,
    },
  });
}

export async function getChoirSetlistFixture(id: string): Promise<ApiSuccess<ChoirSetlistFixture>> {
  const row = choirStore.find((item) => item.id === id && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  return fixtureOk(toChoirDetail(row));
}

export async function createChoirSetlistFixture(
  choirId: string,
  body: CreateChoirSetlistBody,
): Promise<ApiSuccess<ChoirSetlistFixture>> {
  const row: StoredChoir = {
    id: String(nextChoirId++),
    choir_id: choirId,
    service_occurrence_id: body.service_occurrence_id ?? null,
    title: body.title,
    service_date: body.service_date,
    note: body.note ?? null,
    created_by_user_id: '41',
    deleted_at: null,
    pieces: [],
  };
  choirStore = [row, ...choirStore];
  return fixtureOk(toChoirDetail(row));
}

export async function patchChoirSetlistFixture(
  id: string,
  body: PatchChoirSetlistBody,
): Promise<ApiSuccess<ChoirSetlistFixture>> {
  const row = choirStore.find((item) => item.id === id && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  if (body.title !== undefined) row.title = body.title;
  if (body.service_date !== undefined) row.service_date = body.service_date;
  if (body.service_occurrence_id !== undefined) row.service_occurrence_id = body.service_occurrence_id;
  if (body.note !== undefined) row.note = body.note;
  return fixtureOk(toChoirDetail(row));
}

export async function archiveChoirSetlistFixture(
  id: string,
): Promise<ApiSuccess<{ deleted: boolean }>> {
  const row = choirStore.find((item) => item.id === id && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  row.deleted_at = new Date().toISOString();
  return fixtureOk({ deleted: true });
}

export async function restoreChoirSetlistFixture(id: string): Promise<ApiSuccess<ChoirSetlistFixture>> {
  const row = choirStore.find((item) => item.id === id && item.deleted_at != null);
  if (!row) notFound('보관된 콘티를 찾을 수 없습니다.');
  row.deleted_at = null;
  return fixtureOk(toChoirDetail(row));
}

export async function addChoirSetlistPieceFixture(
  setlistId: string,
  body: CreateChoirSetlistPieceBody,
): Promise<ApiSuccess<ChoirSetlistPieceFixture>> {
  const row = choirStore.find((item) => item.id === setlistId && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  const piece: StoredChoirPiece = {
    id: String(nextPieceId++),
    title: body.title,
    sort_order: body.sort_order,
    duration_seconds: body.duration_seconds ?? null,
    score_file_id: body.score_file_id ?? null,
    note: body.note ?? null,
    deleted_at: null,
  };
  row.pieces.push(piece);
  return fixtureOk({
    id: piece.id,
    title: piece.title,
    sort_order: piece.sort_order,
    duration_seconds: piece.duration_seconds,
    score_file_id: piece.score_file_id,
    note: piece.note,
  });
}

export async function reorderChoirSetlistPiecesFixture(
  setlistId: string,
  body: ReorderChoirSetlistPiecesBody,
): Promise<ApiSuccess<ChoirSetlistFixture>> {
  const row = choirStore.find((item) => item.id === setlistId && item.deleted_at == null);
  if (!row) notFound('콘티를 찾을 수 없습니다.');
  const active = row.pieces.filter((piece) => piece.deleted_at == null);
  assertReorder(
    active.map((piece) => piece.id),
    body.ordered_ids,
    body.expected_item_count,
  );
  body.ordered_ids.forEach((id, index) => {
    const piece = row.pieces.find((rowPiece) => rowPiece.id === id);
    if (piece) piece.sort_order = index + 1;
  });
  return fixtureOk(toChoirDetail(row));
}

export async function patchChoirSetlistPieceFixture(
  id: string,
  body: PatchChoirSetlistPieceBody,
): Promise<ApiSuccess<ChoirSetlistPieceFixture>> {
  for (const setlist of choirStore) {
    const piece = setlist.pieces.find((row) => row.id === id && row.deleted_at == null);
    if (!piece || setlist.deleted_at != null) continue;
    if (body.title !== undefined) piece.title = body.title;
    if (body.sort_order !== undefined) piece.sort_order = body.sort_order;
    if (body.duration_seconds !== undefined) piece.duration_seconds = body.duration_seconds;
    if (body.score_file_id !== undefined) piece.score_file_id = body.score_file_id;
    if (body.note !== undefined) piece.note = body.note;
    return fixtureOk({
      id: piece.id,
      title: piece.title,
      sort_order: piece.sort_order,
      duration_seconds: piece.duration_seconds,
      score_file_id: piece.score_file_id,
      note: piece.note,
    });
  }
  notFound('콘티 곡목을 찾을 수 없습니다.');
}

export async function archiveChoirSetlistPieceFixture(
  id: string,
): Promise<ApiSuccess<{ deleted: boolean }>> {
  for (const setlist of choirStore) {
    const piece = setlist.pieces.find((row) => row.id === id && row.deleted_at == null);
    if (!piece || setlist.deleted_at != null) continue;
    piece.deleted_at = new Date().toISOString();
    return fixtureOk({ deleted: true });
  }
  notFound('콘티 곡목을 찾을 수 없습니다.');
}

export async function restoreChoirSetlistPieceFixture(
  id: string,
): Promise<ApiSuccess<ChoirSetlistPieceFixture>> {
  for (const setlist of choirStore) {
    const piece = setlist.pieces.find((row) => row.id === id && row.deleted_at != null);
    if (!piece) continue;
    piece.deleted_at = null;
    return fixtureOk({
      id: piece.id,
      title: piece.title,
      sort_order: piece.sort_order,
      duration_seconds: piece.duration_seconds,
      score_file_id: piece.score_file_id,
      note: piece.note,
    });
  }
  notFound('보관된 콘티 곡목을 찾을 수 없습니다.');
}
