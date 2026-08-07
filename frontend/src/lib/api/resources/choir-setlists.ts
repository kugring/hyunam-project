import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess, ListData } from '@/lib/api/envelope';
import {
  addChoirSetlistPieceFixture,
  archiveChoirSetlistFixture,
  archiveChoirSetlistPieceFixture,
  createChoirSetlistFixture,
  getChoirSetlistFixture,
  listChoirSetlistFixtures,
  patchChoirSetlistFixture,
  patchChoirSetlistPieceFixture,
  reorderChoirSetlistPiecesFixture,
  restoreChoirSetlistFixture,
  restoreChoirSetlistPieceFixture,
} from '@/lib/api/fixtures/setlists';
import type { components } from '@/lib/api/schema';

export type ChoirSetlist = components['schemas']['ChoirSetlistDto'];
export type ChoirSetlistPiece = components['schemas']['ChoirSetlistPieceDto'];
export type CreateChoirSetlistBody = components['schemas']['CreateChoirSetlistBodyDto'];
export type PatchChoirSetlistBody = components['schemas']['PatchChoirSetlistBodyDto'];
export type CreateChoirSetlistPieceBody = components['schemas']['CreateChoirSetlistPieceBodyDto'];
export type PatchChoirSetlistPieceBody = components['schemas']['PatchChoirSetlistPieceBodyDto'];
export type ReorderChoirSetlistPiecesBody = components['schemas']['ReorderChoirSetlistPiecesBodyDto'];
export type DeleteChoirSetlistResult = components['schemas']['DeleteChoirSetlistResponseDto'];
export type DeleteChoirSetlistPieceResult = components['schemas']['DeleteChoirSetlistPieceResponseDto'];

export async function listChoirSetlists(
  choirId: string,
  options?: { cursor?: string | null; limit?: number; signal?: AbortSignal },
): Promise<ApiSuccess<ListData<ChoirSetlist>>> {
  const config = getApiConfig();
  if (!config.live) {
    return listChoirSetlistFixtures(choirId, {
      cursor: options?.cursor,
      limit: options?.limit,
    });
  }
  return apiRequest<ListData<ChoirSetlist>>({
    path: `/worship/choirs/${choirId}/setlists`,
    query: { cursor: options?.cursor, limit: options?.limit },
    signal: options?.signal,
    config,
  });
}

export async function getChoirSetlist(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<ChoirSetlist>> {
  const config = getApiConfig();
  if (!config.live) return getChoirSetlistFixture(id);
  return apiRequest<ChoirSetlist>({
    path: `/worship/choir-setlists/${id}`,
    signal: options?.signal,
    config,
  });
}

export async function createChoirSetlist(
  choirId: string,
  body: CreateChoirSetlistBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<ChoirSetlist>> {
  const config = getApiConfig();
  if (!config.live) return createChoirSetlistFixture(choirId, body);
  return apiRequest<ChoirSetlist>({
    method: 'POST',
    path: `/worship/choirs/${choirId}/setlists`,
    body,
    signal: options?.signal,
    config,
  });
}

export async function patchChoirSetlist(
  id: string,
  body: PatchChoirSetlistBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<ChoirSetlist>> {
  const config = getApiConfig();
  if (!config.live) return patchChoirSetlistFixture(id, body);
  return apiRequest<ChoirSetlist>({
    method: 'PATCH',
    path: `/worship/choir-setlists/${id}`,
    body,
    signal: options?.signal,
    config,
  });
}

export async function archiveChoirSetlist(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<DeleteChoirSetlistResult>> {
  const config = getApiConfig();
  if (!config.live) return archiveChoirSetlistFixture(id);
  return apiRequest<DeleteChoirSetlistResult>({
    method: 'DELETE',
    path: `/worship/choir-setlists/${id}`,
    signal: options?.signal,
    config,
  });
}

export async function restoreChoirSetlist(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<ChoirSetlist>> {
  const config = getApiConfig();
  if (!config.live) return restoreChoirSetlistFixture(id);
  return apiRequest<ChoirSetlist>({
    method: 'POST',
    path: `/worship/choir-setlists/${id}/restore`,
    signal: options?.signal,
    config,
  });
}

export async function addChoirSetlistPiece(
  setlistId: string,
  body: CreateChoirSetlistPieceBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<ChoirSetlistPiece>> {
  const config = getApiConfig();
  if (!config.live) return addChoirSetlistPieceFixture(setlistId, body);
  return apiRequest<ChoirSetlistPiece>({
    method: 'POST',
    path: `/worship/choir-setlists/${setlistId}/pieces`,
    body,
    signal: options?.signal,
    config,
  });
}

/** 일괄 재배열. 개별 sort_order PATCH로 맞바꾸지 않는다. */
export async function reorderChoirSetlistPieces(
  setlistId: string,
  body: ReorderChoirSetlistPiecesBody,
  options?: { signal?: AbortSignal; idempotencyKey?: string },
): Promise<ApiSuccess<ChoirSetlist>> {
  const config = getApiConfig();
  if (!config.live) return reorderChoirSetlistPiecesFixture(setlistId, body);
  return apiRequest<ChoirSetlist>({
    method: 'POST',
    path: `/worship/choir-setlists/${setlistId}/pieces/reorder`,
    body,
    signal: options?.signal,
    idempotencyKey: options?.idempotencyKey,
    config,
  });
}

export async function patchChoirSetlistPiece(
  id: string,
  body: PatchChoirSetlistPieceBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<ChoirSetlistPiece>> {
  const config = getApiConfig();
  if (!config.live) return patchChoirSetlistPieceFixture(id, body);
  return apiRequest<ChoirSetlistPiece>({
    method: 'PATCH',
    path: `/worship/choir-setlist-pieces/${id}`,
    body,
    signal: options?.signal,
    config,
  });
}

export async function archiveChoirSetlistPiece(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<DeleteChoirSetlistPieceResult>> {
  const config = getApiConfig();
  if (!config.live) return archiveChoirSetlistPieceFixture(id);
  return apiRequest<DeleteChoirSetlistPieceResult>({
    method: 'DELETE',
    path: `/worship/choir-setlist-pieces/${id}`,
    signal: options?.signal,
    config,
  });
}

export async function restoreChoirSetlistPiece(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<ChoirSetlistPiece>> {
  const config = getApiConfig();
  if (!config.live) return restoreChoirSetlistPieceFixture(id);
  return apiRequest<ChoirSetlistPiece>({
    method: 'POST',
    path: `/worship/choir-setlist-pieces/${id}/restore`,
    signal: options?.signal,
    config,
  });
}
