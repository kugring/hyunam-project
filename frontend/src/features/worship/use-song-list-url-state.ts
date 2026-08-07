import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import type { DataTableDensity } from '@/components/ui/data-table';
import type { SongListStatus } from '@/lib/api/resources/songs';
import { usePersistentState } from '@/lib/use-persistent-state';

const HIDE_STORAGE_KEY = 'worship.songs.hide';
const DENSITY_STORAGE_KEY = 'worship.songs.density';

/** 가시성 메뉴에서 숨길 수 있는 열. title·actions는 alwaysVisible. */
export const SONG_HIDABLE_COLUMN_KEYS = [
  'default_key',
  'last_scheduled_at',
  'setlist_use_count',
  'tags',
] as const;

export type SongHidableColumnKey = (typeof SONG_HIDABLE_COLUMN_KEYS)[number];

export type SongListUrlState = {
  q: string;
  status: SongListStatus;
  tag: string | null;
  hiddenColumnKeys: string[];
  density: DataTableDensity;
  setQ: (q: string) => void;
  setStatus: (status: SongListStatus) => void;
  setTag: (tag: string | null) => void;
  setHiddenColumnKeys: (keys: string[]) => void;
  setDensity: (density: DataTableDensity) => void;
};

/**
 * 곡 라이브러리 URL·취향 상태.
 * cursor는 URL에 넣지 않는다(공유·새로고침 시 결과 미끄러짐 방지).
 * hide·density는 URL 우선, 없으면 localStorage.
 */
export function useSongListUrlState(): SongListUrlState {
  const [params, setParams] = useSearchParams();
  const [storedHide, setStoredHide] = usePersistentState<string[]>(
    HIDE_STORAGE_KEY,
    [],
    parseHideArray,
  );
  const [storedDensity, setStoredDensity] = usePersistentState<DataTableDensity>(
    DENSITY_STORAGE_KEY,
    'comfortable',
    parseDensity,
  );

  const q = params.get('q') ?? '';
  const status: SongListStatus = params.get('status') === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE';
  const tagRaw = params.get('tag');
  const tag = tagRaw && tagRaw.trim().length > 0 ? tagRaw.trim() : null;

  const hideParam = params.get('hide');
  const densityParam = params.get('density');

  const hiddenColumnKeys = useMemo(() => {
    if (hideParam !== null) return parseHideCsv(hideParam);
    return storedHide;
  }, [hideParam, storedHide]);

  const density: DataTableDensity = useMemo(() => {
    const fromUrl = parseDensity(densityParam);
    if (fromUrl) return fromUrl;
    return storedDensity;
  }, [densityParam, storedDensity]);

  const patchParams = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          mutate(next);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const setQ = useCallback(
    (nextQ: string) => {
      patchParams((next) => {
        const trimmed = nextQ.trim();
        if (trimmed.length === 0) next.delete('q');
        else next.set('q', nextQ);
      });
    },
    [patchParams],
  );

  const setStatus = useCallback(
    (nextStatus: SongListStatus) => {
      patchParams((next) => {
        if (nextStatus === 'ARCHIVED') next.set('status', 'ARCHIVED');
        else next.delete('status');
      });
    },
    [patchParams],
  );

  const setTag = useCallback(
    (nextTag: string | null) => {
      patchParams((next) => {
        if (nextTag === null || nextTag.trim().length === 0) next.delete('tag');
        else next.set('tag', nextTag.trim());
      });
    },
    [patchParams],
  );

  const setHiddenColumnKeys = useCallback(
    (keys: string[]) => {
      const cleaned = sanitizeHideKeys(keys);
      setStoredHide(cleaned);
      patchParams((next) => {
        if (cleaned.length === 0) next.delete('hide');
        else next.set('hide', cleaned.join(','));
      });
    },
    [patchParams, setStoredHide],
  );

  const setDensity = useCallback(
    (next: DataTableDensity) => {
      setStoredDensity(next);
      patchParams((paramsNext) => {
        if (next === 'comfortable') paramsNext.delete('density');
        else paramsNext.set('density', next);
      });
    },
    [patchParams, setStoredDensity],
  );

  return {
    q,
    status,
    tag,
    hiddenColumnKeys,
    density,
    setQ,
    setStatus,
    setTag,
    setHiddenColumnKeys,
    setDensity,
  };
}

function parseHideArray(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  if (!raw.every((item) => typeof item === 'string')) return null;
  return sanitizeHideKeys(raw);
}

function parseHideCsv(csv: string): string[] {
  if (csv.trim().length === 0) return [];
  return sanitizeHideKeys(csv.split(','));
}

function sanitizeHideKeys(keys: readonly string[]): string[] {
  const allowed = new Set<string>(SONG_HIDABLE_COLUMN_KEYS);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const key of keys) {
    const trimmed = key.trim();
    if (!allowed.has(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function parseDensity(raw: unknown): DataTableDensity | null {
  if (raw === 'compact' || raw === 'comfortable') return raw;
  return null;
}
