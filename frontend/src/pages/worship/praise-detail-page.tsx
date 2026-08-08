import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import {
  cueTitle,
  EXIT_LABELS,
  formatDuration,
  formatTrackStep,
  splitBySection,
  sumDuration,
} from '@/features/worship/cue-labels';
import { daysUntil, formatDDay, formatSeoulDateTime } from '@/features/worship/d-day';
import {
  getLineup,
  getPraise,
  getSetListByPraise,
  listPraiseComments,
  type Cue,
  type Lineup,
  type Praise,
  type PraiseComment,
  type SetList,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type Loaded = {
  praise: Praise;
  setList: SetList | null;
  lineup: Lineup | null;
  comments: PraiseComment[];
};

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; data: Loaded };

/** 예배 상세 — 주제·말씀 / 콘티 / 편성 3단 + 의견(재설계 §7.2). */
export function WorshipPraiseDetailPage() {
  const { teamId = '', praiseId = '' } = useParams();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function load() {
      try {
        const praise = await getPraise(praiseId, { signal });
        // 콘티·편성·의견은 아직 없을 수 있다. 없다고 화면 전체를 실패시키지 않는다.
        const [setList, lineup, comments] = await Promise.all([
          getSetListByPraise(praiseId, { signal }).catch(() => null),
          getLineup(praiseId, { signal }).catch(() => null),
          listPraiseComments(praiseId, { signal }).catch(() => null),
        ]);
        setState({
          kind: 'ready',
          data: {
            praise: praise.data,
            setList: setList?.data ?? null,
            lineup: lineup?.data ?? null,
            comments: comments?.data.items ?? [],
          },
        });
      } catch (error) {
        if (signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      }
    }

    void load();
    return () => controller.abort();
  }, [praiseId]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="불러오지 못했습니다" description={state.message} />;
  }

  const { praise, setList, lineup, comments } = state.data;
  const days = daysUntil(praise.scheduled_at, new Date());

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/worship" className="text-sm text-muted-foreground hover:underline">
            ← 홈
          </Link>
          <h1 className="mt-1 text-2xl font-bold">
            {formatSeoulDateTime(praise.scheduled_at)} · {praise.title}
          </h1>
        </div>
        <p className="text-3xl font-bold tabular-nums">{formatDDay(days)}</p>
      </header>

      <WordPanel praise={praise} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <SetListPanel setList={setList} teamId={teamId} praiseId={praiseId} />
        <div className="flex flex-col gap-6">
          <LineupPanel lineup={lineup} teamId={teamId} praiseId={praiseId} />
          <CommentPanel comments={comments} />
        </div>
      </div>
    </section>
  );
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-panel)] p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function WordPanel({ praise }: { praise: Praise }) {
  const missing = praise.theme === null && praise.scripture_reference === null;
  return (
    <Panel title="주제 · 말씀">
      {missing ? (
        <p className="text-sm text-muted-foreground">
          아직 없습니다. 목사님 또는 인도자가 입력합니다.
        </p>
      ) : (
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div className="flex gap-2">
            <dt className="text-muted-foreground">주제</dt>
            <dd className="font-medium">{praise.theme ?? '미정'}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted-foreground">본문</dt>
            <dd className="font-medium">{praise.scripture_reference ?? '미정'}</dd>
          </div>
        </dl>
      )}
      {praise.sermon_note !== null && (
        <p className="mt-3 whitespace-pre-wrap text-sm">{praise.sermon_note}</p>
      )}
    </Panel>
  );
}

function SetListPanel({
  setList,
  teamId,
  praiseId,
}: {
  setList: SetList | null;
  teamId: string;
  praiseId: string;
}) {
  const edit = (
    <Button asChild size="sm" variant="outline">
      <Link to={`/worship/teams/${teamId}/praises/${praiseId}/setlist`}>편집</Link>
    </Button>
  );

  if (setList === null || setList.cues.length === 0) {
    return (
      <Panel title="콘티" action={edit}>
        <EmptyState title="콘티가 비어 있습니다" description="인도자가 곡과 순서를 정합니다." />
      </Panel>
    );
  }

  const groups = splitBySection(setList.cues);
  // 구역 Cue는 구분선으로 그려 목록에서 빠지므로, 표시 번호를 다시 매긴다.
  // `sort_order`를 그대로 쓰면 4 다음이 6이 되어 "5번은 어디 갔지?"가 된다.
  let displayNo = 0;

  return (
    <Panel title="콘티" action={edit}>
      <p className="mb-3 text-sm text-muted-foreground">
        총 {formatDuration(setList.total_duration_seconds)}
        {setList.duration_unknown_count > 0 && ` · 미정 ${setList.duration_unknown_count}곡`}
      </p>
      <ol className="flex flex-col gap-4">
        {groups.map((group, groupIndex) => {
          const total = sumDuration(group.cues);
          return (
            <li key={`${group.title ?? 'root'}-${groupIndex}`}>
              {group.title !== null && (
                <div className="mb-2 flex items-baseline gap-3">
                  <h3 className="text-sm font-semibold">▬ {group.title}</h3>
                  <span className="text-xs text-muted-foreground">
                    {formatDuration(total.seconds)}
                    {total.unknown > 0 && ` · 미정 ${total.unknown}`}
                  </span>
                </div>
              )}
              <ol className="flex flex-col gap-2">
                {group.cues.map((cue) => {
                  displayNo += 1;
                  return (
                    <li key={cue.id}>
                      <CueRow cue={cue} no={displayNo} />
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function CueRow({ cue, no }: { cue: Cue; no: number }) {
  const isTrack = cue.kind === 'TRACK';
  return (
    <div
      className={cn(
        'rounded-lg border px-3 py-2',
        isTrack
          ? 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]'
          : 'border-dashed border-border bg-transparent',
      )}
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-sm font-medium">
          {no}. {cueTitle(cue)}
        </span>
        {cue.performance_key !== null && <Badge variant="brand">{cue.performance_key}</Badge>}
        {cue.rendition_artist !== null && (
          <span className="text-xs text-muted-foreground">{cue.rendition_artist}</span>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {formatDuration(cue.duration_seconds)}
        </span>
      </div>

      {cue.track_steps.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          {cue.track_steps.map(formatTrackStep).join(' → ')}
        </p>
      )}

      {cue.exit_type !== 'STOP' && (
        <p className="mt-1 text-xs">
          <span className="text-muted-foreground">넘김</span>{' '}
          <span className="font-medium">{EXIT_LABELS[cue.exit_type] ?? cue.exit_type}</span>
          {cue.exit_key !== null && ` (${cue.exit_key})`}
          {cue.exit_note !== null && ` — ${cue.exit_note}`}
        </p>
      )}
    </div>
  );
}

function LineupPanel({
  lineup,
  teamId,
  praiseId,
}: {
  lineup: Lineup | null;
  teamId: string;
  praiseId: string;
}) {
  const edit = (
    <Button asChild size="sm" variant="outline">
      <Link to={`/worship/teams/${teamId}/praises/${praiseId}/lineup`}>배정</Link>
    </Button>
  );

  if (lineup === null || lineup.slots.length === 0) {
    return (
      <Panel title="편성" action={edit}>
        <EmptyState title="편성이 비어 있습니다" description="인도자가 세션을 배정합니다." />
      </Panel>
    );
  }

  return (
    <Panel title="편성" action={edit}>
      <p className="mb-3 flex items-center gap-2 text-sm">
        <Badge variant={lineup.status === 'CONFIRMED' ? 'success' : 'warning'}>
          {lineup.status === 'CONFIRMED' ? '확정' : '초안'}
        </Badge>
        {lineup.unassigned_count > 0 && (
          <span className="text-muted-foreground">빈 자리 {lineup.unassigned_count}개</span>
        )}
      </p>
      <ul className="flex flex-col gap-2">
        {lineup.slots.map((slot) => (
          <li key={slot.id} className="flex flex-wrap items-baseline gap-2 text-sm">
            <span className="w-24 shrink-0 text-muted-foreground">{slot.session_role_name}</span>
            <span className={cn('font-medium', slot.user_name === null && 'text-muted-foreground')}>
              {slot.user_name ?? '미정'}
            </span>
            {slot.availability_status !== null && (
              <span className="text-xs">
                <span aria-hidden="true">⚠</span>{' '}
                {slot.availability_status === 'UNAVAILABLE' ? '불가' : '애매'}
                {slot.availability_note !== null && ` — ${slot.availability_note}`}
              </span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function CommentPanel({ comments }: { comments: PraiseComment[] }) {
  if (comments.length === 0) {
    return (
      <Panel title="의견 · 곡 추천">
        <EmptyState title="아직 의견이 없습니다" description="팀원 누구나 남길 수 있습니다." />
      </Panel>
    );
  }

  const roots = comments.filter((comment) => comment.parent_id === null);

  return (
    <Panel title="의견 · 곡 추천">
      <ul className="flex flex-col gap-3">
        {roots.map((root) => (
          <li key={root.id} className="text-sm">
            <p className="font-medium">{root.author_name ?? '알 수 없음'}</p>
            <p className="mt-0.5">{root.content}</p>
            {root.song_title !== null && (
              <p className="mt-1">
                <Badge variant="info">🎵 {root.song_title}</Badge>
              </p>
            )}
            <ul className="mt-2 flex flex-col gap-2 border-l-2 border-border pl-3">
              {comments
                .filter((reply) => reply.parent_id === root.id)
                .map((reply) => (
                  <li key={reply.id}>
                    <p className="font-medium">{reply.author_name ?? '알 수 없음'}</p>
                    <p className="mt-0.5">{reply.content}</p>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
