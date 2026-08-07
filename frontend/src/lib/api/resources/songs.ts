import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess, ListData } from '@/lib/api/envelope';
import {
  archiveSongFixture,
  createSongFixture,
  getSongFixture,
  listSongFixtures,
  listSongTagFixtures,
  patchSongFixture,
  restoreSongFixture,
} from '@/lib/api/fixtures/songs';
import type { components, operations } from '@/lib/api/schema';

/** OpenAPI `SongDto` 별칭. 손으로 필드를 다시 정의하지 않는다. */
export type Song = components['schemas']['SongDto'];
export type CreateSongBody = components['schemas']['CreateSongBodyDto'];
export type PatchSongBody = components['schemas']['PatchSongBodyDto'];
export type DeleteSongResult = components['schemas']['DeleteSongResponseDto'];

type ListSongsQuery = NonNullable<operations['SongsController_list']['parameters']['query']>;
export type SongListStatus = NonNullable<ListSongsQuery['status']>;

export type ListSongsOptions = {
  q?: string;
  status?: SongListStatus;
  tag?: string | null;
  cursor?: string | null;
  limit?: number;
  signal?: AbortSignal;
};

/**
 * 곡 목록·검색.
 * OpenAPI `GET /worship/songs` — `q`·`status`·`tag` AND, 정렬 `id desc` 고정.
 * live off면 fixture.
 */
export async function listSongs(
  options: ListSongsOptions = {},
): Promise<ApiSuccess<ListData<Song>>> {
  const config = getApiConfig();
  if (!config.live) {
    return listSongFixtures({
      q: options.q,
      status: options.status,
      tag: options.tag,
      cursor: options.cursor,
      limit: options.limit,
    });
  }

  return apiRequest<ListData<Song>>({
    path: '/worship/songs',
    query: {
      q: options.q,
      status: options.status,
      tag: options.tag,
      cursor: options.cursor,
      limit: options.limit,
    },
    signal: options.signal,
    config,
  });
}

/** OpenAPI `GET /worship/songs/tags` — 활성 곡 태그 사전. */
export async function listSongTags(options?: {
  signal?: AbortSignal;
}): Promise<ApiSuccess<string[]>> {
  const config = getApiConfig();
  if (!config.live) {
    return listSongTagFixtures();
  }

  return apiRequest<string[]>({
    path: '/worship/songs/tags',
    signal: options?.signal,
    config,
  });
}

/** OpenAPI `GET /worship/songs/{id}` — 활성 곡만. 보관 곡은 404. */
export async function getSong(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Song>> {
  const config = getApiConfig();
  if (!config.live) {
    return getSongFixture(id);
  }

  return apiRequest<Song>({
    path: `/worship/songs/${id}`,
    signal: options?.signal,
    config,
  });
}

/** OpenAPI `POST /worship/songs` */
export async function createSong(
  body: CreateSongBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Song>> {
  const config = getApiConfig();
  if (!config.live) {
    return createSongFixture(body);
  }

  return apiRequest<Song>({
    method: 'POST',
    path: '/worship/songs',
    body,
    signal: options?.signal,
    config,
  });
}

/** OpenAPI `PATCH /worship/songs/{id}` */
export async function patchSong(
  id: string,
  body: PatchSongBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Song>> {
  const config = getApiConfig();
  if (!config.live) {
    return patchSongFixture(id, body);
  }

  return apiRequest<Song>({
    method: 'PATCH',
    path: `/worship/songs/${id}`,
    body,
    signal: options?.signal,
    config,
  });
}

/** OpenAPI `DELETE /worship/songs/{id}` — soft delete(보관). */
export async function archiveSong(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<DeleteSongResult>> {
  const config = getApiConfig();
  if (!config.live) {
    return archiveSongFixture(id);
  }

  return apiRequest<DeleteSongResult>({
    method: 'DELETE',
    path: `/worship/songs/${id}`,
    signal: options?.signal,
    config,
  });
}

/** OpenAPI `POST /worship/songs/{id}/restore` */
export async function restoreSong(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<Song>> {
  const config = getApiConfig();
  if (!config.live) {
    return restoreSongFixture(id);
  }

  return apiRequest<Song>({
    method: 'POST',
    path: `/worship/songs/${id}/restore`,
    signal: options?.signal,
    config,
  });
}
