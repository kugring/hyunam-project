import { useEffect, useMemo, useState } from 'react';
import { LibraryDraggable } from '@/components/dnd';
import { SearchInput } from '@/components/ui/search-input';
import { Skeleton } from '@/components/ui/skeleton';
import { listSongs, type Song } from '@/lib/api/resources/songs';
import { cn } from '@/lib/utils';

type SetlistSongLibraryPaneProps = {
  canManage: boolean;
  /** 이미 콘티에 있는 song_id — 중복 허용 안내 배지용 */
  presentSongIds: ReadonlySet<string>;
  className?: string;
};

/**
 * Praise 곡 라이브러리 패널 — 콘티로 드래그 소스.
 * Choir는 Song을 참조하지 않으므로 이 패널을 쓰지 않는다.
 */
export function SetlistSongLibraryPane({
  canManage,
  presentSongIds,
  className,
}: SetlistSongLibraryPaneProps) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const res = await listSongs({ status: 'ACTIVE', limit: 50 });
        if (cancelled) return;
        setSongs(res.data.items);
        setError(null);
      } catch {
        if (!cancelled) setError('곡 목록을 불러오지 못했습니다.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (song) =>
        song.title.toLowerCase().includes(q) ||
        (song.artist ?? '').toLowerCase().includes(q) ||
        (song.tags ?? []).some((tag) => tag.toLowerCase().includes(q)),
    );
  }, [query, songs]);

  return (
    <aside
      aria-label="곡 라이브러리"
      className={cn(
        'flex h-full min-h-0 w-full flex-col border-r border-worship-item-border bg-worship-surface',
        className,
      )}
    >
      <div className="shrink-0 border-b border-worship-item-border bg-worship-hero px-3 py-3">
        <p className="text-sm font-medium">
          곡 라이브러리
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {canManage ? '핸들로 끌어 콘티에 넣으세요.' : '읽기 전용입니다.'}
        </p>
        <SearchInput
          containerClassName="mt-2"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="곡·태그 검색"
          aria-label="곡 검색"
        />
      </div>

      {loading ? (
        <div className="flex flex-col gap-2 p-3" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <p className="p-3 text-sm text-destructive-text">{error}</p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto p-2" role="list" aria-label="검색된 곡">
          {filtered.length === 0 ? (
            <li className="px-2 py-6 text-center text-sm text-muted-foreground">
              맞는 곡이 없습니다.
            </li>
          ) : (
            filtered.map((song) => {
              const already = presentSongIds.has(song.id);
              return (
                <LibraryDraggable
                  key={song.id}
                  songId={song.id}
                  title={song.title}
                  defaultKey={song.default_key}
                  disabled={!canManage}
                  alreadyInSetlist={already}
                >
                  {({ handle }) => (
                    <div
                      className={cn(
                        'flex items-center gap-1 rounded-lg border border-worship-item-border bg-worship-item-bg px-1 py-1 shadow-worship-item',
                        'transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                        'hover:border-area-worship/50 hover:bg-worship-item-hover-bg hover:shadow-worship-item-hover',
                      )}
                    >
                      {canManage ? handle : <span className="size-11 shrink-0" aria-hidden />}
                      <div className="min-w-0 flex-1 py-1.5 pr-2">
                        <p className="truncate text-sm font-medium">{song.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          {song.default_key ? (
                            <span className="font-semibold tabular-nums text-area-worship-text">
                              {song.default_key}
                            </span>
                          ) : null}
                          {song.artist ? <span className="truncate">{song.artist}</span> : null}
                          {already ? (
                            <span className="rounded-md border border-border bg-muted px-1.5 py-0.5">
                              이미 있음
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  )}
                </LibraryDraggable>
              );
            })
          )}
        </ul>
      )}
    </aside>
  );
}
