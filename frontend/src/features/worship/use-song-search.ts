import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiClientError } from '@/lib/api/envelope';
import {
  listSongs,
  type Song,
  type SongListStatus,
} from '@/lib/api/resources/songs';

export type UseSongSearchOptions = {
  /** 확정된 검색어. debounce는 호출자가 처리한다. */
  q: string;
  /** 생략 시 ACTIVE. ALL은 서버에 없다. */
  status: SongListStatus;
  tag: string | null;
  limit?: number;
  enabled?: boolean;
};

export type UseSongSearchResult = {
  items: Song[];
  /** 첫 페이지 로딩 */
  loading: boolean;
  /** 더 보기 로딩 */
  loadingMore: boolean;
  error: string | null;
  hasNext: boolean;
  loadMore: () => void;
  reload: () => void;
};

type PageState = {
  items: Song[];
  nextCursor: string | null;
  hasNext: boolean;
};

const EMPTY_PAGE: PageState = {
  items: [],
  nextCursor: null,
  hasNext: false,
};

/**
 * 곡 목록 검색·커서 더보기.
 * URL을 읽거나 쓰지 않는다(콘티 곡 피커 모달에서도 재사용).
 *
 * 경쟁 상태 방지:
 * 1. 필터 키가 바뀌면 AbortController로 이전 fetch를 취소한다.
 * 2. 요청마다 세대 번호(seq)를 올리고, 응답 적용 전에 현재 seq와 일치하는지 확인한다
 *    (abort만으로는 이미 resolve된 Promise·fixture 동기 경로를 막지 못할 수 있다).
 * 3. 언마운트 시 abort하고 상태 갱신을 건너뛴다.
 * 4. loadMore는 in-flight 커서 가드로 같은 커서를 두 번 요청하지 않는다.
 */
export function useSongSearch(options: UseSongSearchOptions): UseSongSearchResult {
  const status = options.status;
  const enabled = options.enabled ?? true;
  const { q, tag, limit } = options;

  const [page, setPage] = useState<PageState>(EMPTY_PAGE);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const nextCursorRef = useRef<string | null>(null);
  const hasNextRef = useRef(false);
  const loadMoreInFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    nextCursorRef.current = page.nextCursor;
    hasNextRef.current = page.hasNext;
  }, [page.nextCursor, page.hasNext]);

  useEffect(() => {
    if (!enabled) {
      abortRef.current?.abort();
      seqRef.current += 1;
      loadMoreInFlightRef.current = false;
      setPage(EMPTY_PAGE);
      setLoading(false);
      setLoadingMore(false);
      setError(null);
      return;
    }

    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    loadMoreInFlightRef.current = false;

    setPage(EMPTY_PAGE);
    setLoading(true);
    setLoadingMore(false);
    setError(null);

    void (async () => {
      try {
        const response = await listSongs({
          q,
          status,
          tag,
          limit,
          signal: controller.signal,
        });
        if (!mountedRef.current || seq !== seqRef.current) return;
        setPage({
          items: response.data.items,
          nextCursor: response.data.page_info.next_cursor ?? null,
          hasNext: response.data.page_info.has_next,
        });
        setError(null);
      } catch (err) {
        if (isAbortError(err) || !mountedRef.current || seq !== seqRef.current) return;
        setPage(EMPTY_PAGE);
        setError(toErrorMessage(err));
      } finally {
        if (mountedRef.current && seq === seqRef.current) {
          setLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [q, status, tag, limit, enabled, reloadToken]);

  const loadMore = useCallback(() => {
    if (!enabled) return;
    if (!hasNextRef.current) return;
    if (loadMoreInFlightRef.current) return;
    const cursor = nextCursorRef.current;
    if (!cursor) return;

    const seq = seqRef.current;
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    loadMoreInFlightRef.current = true;
    setLoadingMore(true);
    setError(null);

    void (async () => {
      try {
        const response = await listSongs({
          q,
          status,
          tag,
          limit,
          cursor,
          signal: controller.signal,
        });
        if (!mountedRef.current || seq !== seqRef.current) return;
        setPage((prev) => ({
          items: [...prev.items, ...response.data.items],
          nextCursor: response.data.page_info.next_cursor ?? null,
          hasNext: response.data.page_info.has_next,
        }));
      } catch (err) {
        if (isAbortError(err) || !mountedRef.current || seq !== seqRef.current) return;
        setError(toErrorMessage(err));
      } finally {
        if (seq === seqRef.current) {
          loadMoreInFlightRef.current = false;
          if (mountedRef.current) setLoadingMore(false);
        }
      }
    })();
  }, [enabled, q, status, tag, limit]);

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  return {
    items: page.items,
    loading,
    loadingMore,
    error,
    hasNext: page.hasNext,
    loadMore,
    reload,
  };
}

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') return true;
  if (error instanceof Error && error.name === 'AbortError') return true;
  return false;
}

function toErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error) return error.message;
  return '곡 목록을 불러오지 못했습니다.';
}
