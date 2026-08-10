import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { SkeletonStack } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  createSong,
  listSongs,
  restoreSong,
  type SongListItem,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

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
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listSongs({ q: query, status }, { signal: controller.signal })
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
  }, [query, status, reloadKey]);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">곡</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            제목이 여러 개인 곡이 있습니다. 다른 이름으로 찾아도 같이 나옵니다.
          </p>
        </div>
        <Button type="button" size="md" onClick={() => setCreating(true)}>
          곡 추가
        </Button>
      </header>

      {/*
       * 보관한 곡은 기본 목록에서 빠진다. 지운 게 아니라 새 콘티에서 안 보일 뿐이라
       * 되살릴 길이 있어야 한다 — 지난 예배 기록은 그대로 남아 있다.
       */}
      <div className="flex gap-1" role="tablist" aria-label="곡 상태">
        {(
          [
            ['ACTIVE', '쓰는 곡'],
            ['ARCHIVED', '보관함'],
          ] as const
        ).map(([value, label]) => (
          // tabpanel이 없으므로 tab이 아니다 — 상태 필터 토글이다
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            onClick={() => setStatus(value)}
            className={cn(
              'min-h-10 rounded-lg border px-4 text-sm transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              status === value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <CreateSongDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(songId) => {
          setReloadKey((n) => n + 1);
          // 만든 곡으로 바로 보낸다. 출처본·키·악보는 상세에서 붙이므로
          // 목록으로 돌려보내면 방금 만든 곡을 다시 찾아 들어가야 한다.
          navigate(`/worship/songs/${songId}`);
        }}
      />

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
            title={status === 'ARCHIVED' ? '보관한 곡이 없습니다' : '검색 결과가 없습니다'}
            description={
              status === 'ARCHIVED'
                ? '곡 상세에서 보관하면 여기로 옮겨집니다.'
                : '다른 이름으로 다시 찾아 보세요.'
            }
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {state.items.map((song) => (
              <li key={song.id} className="flex items-stretch gap-2">
                <Link
                  to={`/worship/songs/${song.id}`}
                  className="block flex-1 rounded-lg border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-4 py-3 transition-colors hover:bg-[var(--worship-item-hover-bg)]"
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
                {status === 'ARCHIVED' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await restoreSong(song.id);
                        toast.success(`'${song.primary_title}'을(를) 되살렸습니다.`);
                        setReloadKey((n) => n + 1);
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : '되살리지 못했습니다.');
                      }
                    }}
                  >
                    되살리기
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}

/**
 * 곡 등록.
 *
 * 별칭을 여기서 함께 받는다. 곡을 만든 뒤 따로 붙이게 하면 처음부터 이름이 둘인 곡을
 * 두 번에 나눠 넣게 되고, 중간에 그만두면 반쪽만 남는다.
 */
function CreateSongDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (songId: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [aliases, setAliases] = useState('');

  useEffect(() => {
    if (open) {
      setTitle('');
      setAliases('');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="곡 추가"
      description="아티스트·키·악보는 곡을 만든 뒤 출처본으로 붙입니다."
      submitLabel="추가"
      onSubmit={async () => {
        const primary = title.trim();
        if (primary === '') throw new Error('대표 제목을 입력해 주세요.');
        const response = await createSong({
          primary_title: primary,
          aliases: aliases
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line !== ''),
        });
        toast.success(`'${primary}'을(를) 추가했습니다.`);
        onOpenChange(false);
        onCreated(response.data.id);
      }}
    >
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="song-title" className="mb-1 block text-sm font-medium">
            대표 제목
          </label>
          <Input
            id="song-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="예: 약할 때 강함되시네"
            autoFocus
          />
        </div>
        <div>
          <label htmlFor="song-aliases" className="mb-1 block text-sm font-medium">
            다른 이름 <span className="font-normal text-muted-foreground">(선택, 한 줄에 하나)</span>
          </label>
          <Textarea
            id="song-aliases"
            value={aliases}
            onChange={(event) => setAliases(event.target.value)}
            rows={3}
            placeholder={'주 나의 모든 것\nThe Power Of Your Love'}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            여기 적은 이름으로 검색해도 이 곡이 나옵니다.
          </p>
        </div>
      </div>
    </FormDialog>
  );
}
