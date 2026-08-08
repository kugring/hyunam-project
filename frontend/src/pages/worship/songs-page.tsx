import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { SkeletonStack } from '@/components/ui/skeleton';
import { listSongs, type SongListItem } from '@/lib/api/resources/worship';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: SongListItem[] };

/**
 * 곡 라이브러리.
 *
 * 검색은 대표 제목·별칭·아티스트를 함께 매칭하고, 별칭에 걸리면
 * **어떤 별칭에 걸렸는지 결과에 표시한다**. 왜 나왔는지 보이지 않으면 결과를 믿기 어렵다.
 */
export function WorshipSongsPage() {
  const [query, setQuery] = useState('');
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listSongs({ q: query }, { signal: controller.signal })
        .then((response) => setState({ kind: 'ready', items: response.data.items }))
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setState({
            kind: 'error',
            message: error instanceof Error ? error.message : '불러오지 못했습니다.',
          });
        });
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <section className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold">곡</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          제목이 여러 개인 곡이 있습니다. 다른 이름으로 찾아도 같이 나옵니다.
        </p>
      </header>

      <div>
        <label htmlFor="song-search" className="sr-only">
          곡 검색
        </label>
        <Input
          id="song-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="제목 · 별칭 · 아티스트"
        />
      </div>

      {state.kind === 'loading' && <SkeletonStack />}
      {state.kind === 'error' && (
        <ErrorState title="곡을 불러오지 못했습니다" description={state.message} />
      )}
      {state.kind === 'ready' &&
        (state.items.length === 0 ? (
          <EmptyState
            title="검색 결과가 없습니다"
            description="다른 이름으로 다시 찾아 보세요."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {state.items.map((song) => (
              <li key={song.id}>
                <Link
                  to={`/worship/songs/${song.id}`}
                  className="block rounded-lg border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-4 py-3 transition-colors hover:bg-[var(--worship-item-hover-bg)]"
                >
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-medium">{song.primary_title}</span>
                    {song.primary_artist !== null && (
                      <span className="text-sm text-muted-foreground">{song.primary_artist}</span>
                    )}
                  </div>
                  {/* 왜 이 곡이 나왔는지 보여 준다 */}
                  {song.matched_alias !== null && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      별칭 “{song.matched_alias}”으로 검색됨
                    </p>
                  )}
                  {song.tags.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-1">
                      {song.tags.map((tag) => (
                        <Badge key={tag} variant="info">
                          {tag}
                        </Badge>
                      ))}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
