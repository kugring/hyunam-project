import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import { formatDuration, PART_LABELS } from '@/features/worship/cue-labels';
import { formatSeoulDateTime } from '@/features/worship/d-day';
import {
  getSong,
  listSongUsages,
  type SongDetail,
  type SongUsage,
} from '@/lib/api/resources/worship';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; song: SongDetail; usages: SongUsage[] };

const TAG_KIND_LABEL: Record<string, string> = {
  GENRE: '장르',
  MOOD: '분위기',
  USE: '용도',
};

/**
 * 곡 상세.
 *
 * **키는 세 층에서 뜻이 다르다** — 출처본 원키 / 그 악보의 키 / 이번 예배 연주키.
 * 화면에서도 합치지 않고 각자 자리에 둔다.
 */
export function WorshipSongDetailPage() {
  const { songId = '' } = useParams();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    Promise.all([getSong(songId, { signal }), listSongUsages(songId, { signal })])
      .then(([song, usages]) =>
        setState({ kind: 'ready', song: song.data, usages: usages.data.items }),
      )
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });

    return () => controller.abort();
  }, [songId]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="곡을 불러오지 못했습니다" description={state.message} />;
  }

  const { song, usages } = state;

  return (
    <section className="flex flex-col gap-6">
      <header>
        <Link to="/worship/songs" className="text-sm text-muted-foreground hover:underline">
          ← 곡
        </Link>
        <h1 className="mt-1 text-2xl font-bold">{song.primary_title}</h1>
        {song.aliases.length > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">
            다른 이름: {song.aliases.map((alias) => alias.title).join(' · ')}
          </p>
        )}
        {song.tags.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-1">
            {song.tags.map((tag) => (
              <Badge key={tag.id} variant="info">
                {TAG_KIND_LABEL[tag.kind] ?? tag.kind} · {tag.name}
              </Badge>
            ))}
          </p>
        )}
      </header>

      <section>
        <h2 className="mb-3 text-base font-semibold">출처본</h2>
        <ul className="flex flex-col gap-3">
          {song.renditions.map((rendition) => (
            <li
              key={rendition.id}
              className="rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] p-4"
            >
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-medium">{rendition.artist ?? '(아티스트 미상)'}</span>
                {rendition.is_primary && <Badge variant="success">대표</Badge>}
                {rendition.original_key !== null && (
                  <Badge variant="brand">원키 {rendition.original_key}</Badge>
                )}
                <span className="text-sm text-muted-foreground">
                  {formatDuration(rendition.duration_seconds)}
                </span>
                {rendition.source_note !== null && (
                  <span className="text-xs text-muted-foreground">{rendition.source_note}</span>
                )}
              </div>

              {rendition.youtube_url !== null && (
                <p className="mt-2 text-sm">
                  <a
                    href={rendition.youtube_url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="underline"
                  >
                    참고 영상
                  </a>
                </p>
              )}

              {rendition.scores.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-muted-foreground">악보</p>
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {rendition.scores.map((score) => (
                      <li key={score.id}>
                        {/* 같은 출처본이라도 키별 악보가 따로 있다 */}
                        <Badge variant="brand">
                          {score.key ?? '키 미표기'}
                          {score.page_count !== null && ` · ${score.page_count}p`}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {rendition.parts.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  구조:{' '}
                  {rendition.parts
                    .map((part) => part.label ?? PART_LABELS[part.code] ?? part.code)
                    .join(' → ')}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">이 곡을 부른 예배</h2>
        {usages.length === 0 ? (
          <EmptyState title="아직 기록이 없습니다" description="콘티에 넣으면 쌓입니다." />
        ) : (
          <ul className="flex flex-col gap-2">
            {usages.map((usage) => (
              <li
                key={`${usage.praise_id}-${usage.scheduled_at}`}
                className="rounded-lg border border-border px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-medium">
                    {formatSeoulDateTime(usage.scheduled_at)} · {usage.praise_title}
                  </span>
                  {usage.performance_key !== null && (
                    <Badge variant="brand">{usage.performance_key}</Badge>
                  )}
                </div>
                {(usage.theme !== null || usage.scripture_reference !== null) && (
                  <p className="mt-1 text-muted-foreground">
                    {usage.theme ?? '주제 미정'}
                    {usage.scripture_reference !== null && ` · ${usage.scripture_reference}`}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
