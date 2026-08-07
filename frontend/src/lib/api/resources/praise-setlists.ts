import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess, ListData } from '@/lib/api/envelope';
import {
  addPraiseSetlistItemFixture,
  archivePraiseSetlistFixture,
  archivePraiseSetlistItemFixture,
  createPraiseSetlistFixture,
  getPraiseSetlistFixture,
  listPraiseSetlistFixtures,
  patchPraiseSetlistFixture,
  patchPraiseSetlistItemFixture,
  reorderPraiseSetlistItemsFixture,
  restorePraiseSetlistFixture,
  restorePraiseSetlistItemFixture,
} from '@/lib/api/fixtures/setlists';
import type { components } from '@/lib/api/schema';

export type PraiseSetlist = components['schemas']['PraiseSetlistDto'];
export type PraiseSetlistItem = components['schemas']['PraiseSetlistItemDto'];
export type CreatePraiseSetlistBody = components['schemas']['CreatePraiseSetlistBodyDto'];
export type PatchPraiseSetlistBody = components['schemas']['PatchPraiseSetlistBodyDto'];
export type CreatePraiseSetlistItemBody = components['schemas']['CreatePraiseSetlistItemBodyDto'];
export type PatchPraiseSetlistItemBody = components['schemas']['PatchPraiseSetlistItemBodyDto'];
export type ReorderPraiseSetlistItemsBody = components['schemas']['ReorderPraiseSetlistItemsBodyDto'];
export type DeletePraiseSetlistResult = components['schemas']['DeletePraiseSetlistResponseDto'];
export type DeletePraiseSetlistItemResult = components['schemas']['DeletePraiseSetlistItemResponseDto'];

export async function listPraiseSetlists(
  praiseId: string,
  options?: { cursor?: string | null; limit?: number; signal?: AbortSignal },
): Promise<ApiSuccess<ListData<PraiseSetlist>>> {
  const config = getApiConfig();
  if (!config.live) {
    return listPraiseSetlistFixtures(praiseId, {
      cursor: options?.cursor,
      limit: options?.limit,
    });
  }
  return apiRequest<ListData<PraiseSetlist>>({
    path: `/worship/praises/${praiseId}/setlists`,
    query: { cursor: options?.cursor, limit: options?.limit },
    signal: options?.signal,
    config,
  });
}

export async function getPraiseSetlist(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PraiseSetlist>> {
  const config = getApiConfig();
  if (!config.live) return getPraiseSetlistFixture(id);
  return apiRequest<PraiseSetlist>({
    path: `/worship/praise-setlists/${id}`,
    signal: options?.signal,
    config,
  });
}

export async function createPraiseSetlist(
  praiseId: string,
  body: CreatePraiseSetlistBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PraiseSetlist>> {
  const config = getApiConfig();
  if (!config.live) return createPraiseSetlistFixture(praiseId, body);
  return apiRequest<PraiseSetlist>({
    method: 'POST',
    path: `/worship/praises/${praiseId}/setlists`,
    body,
    signal: options?.signal,
    config,
  });
}

export async function patchPraiseSetlist(
  id: string,
  body: PatchPraiseSetlistBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PraiseSetlist>> {
  const config = getApiConfig();
  if (!config.live) return patchPraiseSetlistFixture(id, body);
  return apiRequest<PraiseSetlist>({
    method: 'PATCH',
    path: `/worship/praise-setlists/${id}`,
    body,
    signal: options?.signal,
    config,
  });
}

export async function archivePraiseSetlist(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<DeletePraiseSetlistResult>> {
  const config = getApiConfig();
  if (!config.live) return archivePraiseSetlistFixture(id);
  return apiRequest<DeletePraiseSetlistResult>({
    method: 'DELETE',
    path: `/worship/praise-setlists/${id}`,
    signal: options?.signal,
    config,
  });
}

export async function restorePraiseSetlist(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PraiseSetlist>> {
  const config = getApiConfig();
  if (!config.live) return restorePraiseSetlistFixture(id);
  return apiRequest<PraiseSetlist>({
    method: 'POST',
    path: `/worship/praise-setlists/${id}/restore`,
    signal: options?.signal,
    config,
  });
}

export async function addPraiseSetlistItem(
  setlistId: string,
  body: CreatePraiseSetlistItemBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PraiseSetlistItem>> {
  const config = getApiConfig();
  if (!config.live) return addPraiseSetlistItemFixture(setlistId, body);
  return apiRequest<PraiseSetlistItem>({
    method: 'POST',
    path: `/worship/praise-setlists/${setlistId}/items`,
    body,
    signal: options?.signal,
    config,
  });
}

/** 일괄 재배열. 개별 sort_order PATCH로 맞바꾸지 않는다. */
export async function reorderPraiseSetlistItems(
  setlistId: string,
  body: ReorderPraiseSetlistItemsBody,
  options?: { signal?: AbortSignal; idempotencyKey?: string },
): Promise<ApiSuccess<PraiseSetlist>> {
  const config = getApiConfig();
  if (!config.live) return reorderPraiseSetlistItemsFixture(setlistId, body);
  return apiRequest<PraiseSetlist>({
    method: 'POST',
    path: `/worship/praise-setlists/${setlistId}/items/reorder`,
    body,
    signal: options?.signal,
    idempotencyKey: options?.idempotencyKey,
    config,
  });
}

export async function patchPraiseSetlistItem(
  id: string,
  body: PatchPraiseSetlistItemBody,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PraiseSetlistItem>> {
  const config = getApiConfig();
  if (!config.live) return patchPraiseSetlistItemFixture(id, body);
  return apiRequest<PraiseSetlistItem>({
    method: 'PATCH',
    path: `/worship/praise-setlist-items/${id}`,
    body,
    signal: options?.signal,
    config,
  });
}

export async function archivePraiseSetlistItem(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<DeletePraiseSetlistItemResult>> {
  const config = getApiConfig();
  if (!config.live) return archivePraiseSetlistItemFixture(id);
  return apiRequest<DeletePraiseSetlistItemResult>({
    method: 'DELETE',
    path: `/worship/praise-setlist-items/${id}`,
    signal: options?.signal,
    config,
  });
}

export async function restorePraiseSetlistItem(
  id: string,
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<PraiseSetlistItem>> {
  const config = getApiConfig();
  if (!config.live) return restorePraiseSetlistItemFixture(id);
  return apiRequest<PraiseSetlistItem>({
    method: 'POST',
    path: `/worship/praise-setlist-items/${id}/restore`,
    signal: options?.signal,
    config,
  });
}
