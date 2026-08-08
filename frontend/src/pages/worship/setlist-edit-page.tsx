import { useCallback, useEffect, useState } from 'react';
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
  MOMENT_LABELS,
} from '@/features/worship/cue-labels';
import { useCueReorder } from '@/features/worship/use-cue-reorder';
import {
  getSetListByPraise,
  type Cue,
  type SetList,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; setList: SetList };

/**
 * 콘티 편집.
 *
 * 곡과 멘트가 **한 목록**에 섞이므로 재정렬 대상도 하나다.
 * 드래그 전용으로 만들지 않는다 — 위/아래 버튼과 `aria-live` 안내를 함께 둔다.
 * 태블릿에서 정확한 드래그는 어렵고, 스크린리더로는 아예 불가능하다.
 */
export function WorshipSetListEditPage() {
  const { teamId = '', praiseId = '' } = useParams();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const applySetList = useCallback((next: SetList) => {
    setState({ kind: 'ready', setList: next });
  }, []);

  const setList = state.kind === 'ready' ? state.setList : null;
  const { move, status, message, announcement } = useCueReorder(setList, applySetList);

  useEffect(() => {
    const controller = new AbortController();
    getSetListByPraise(praiseId, { signal: controller.signal })
      .then((response) => setState({ kind: 'ready', setList: response.data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });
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
    return <ErrorState title="콘티를 불러오지 못했습니다" description={state.message} />;
  }

  const cues = state.setList.cues;

  return (
    <section className="flex flex-col gap-5">
      <header>
        <Link
          to={`/worship/teams/${teamId}/praises/${praiseId}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← 예배 상세
        </Link>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-bold">콘티 편집</h1>
          <p className="text-sm text-muted-foreground">
            총 {formatDuration(state.setList.total_duration_seconds)}
            {state.setList.duration_unknown_count > 0 &&
              ` · 미정 ${state.setList.duration_unknown_count}곡`}
          </p>
        </div>
      </header>

      {/* 순서를 바꾼 결과를 스크린리더에도 말해 준다. 시각 피드백만으로는 부족하다. */}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {status === 'error' && message !== null && (
        <ErrorState title="순서를 저장하지 못했습니다" description={message} />
      )}

      {cues.length === 0 ? (
        <EmptyState
          title="아직 비어 있습니다"
          description="곡이나 멘트를 넣어 순서를 만듭니다."
        />
      ) : (
        <ol className="flex flex-col gap-2">
          {cues.map((cue, index) => (
            <li key={cue.id}>
              <EditableCueRow
                cue={cue}
                no={index + 1}
                total={cues.length}
                busy={status === 'saving'}
                onMoveUp={() => void move(cue.id, -1)}
                onMoveDown={() => void move(cue.id, 1)}
              />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function EditableCueRow({
  cue,
  no,
  total,
  busy,
  onMoveUp,
  onMoveDown,
}: {
  cue: Cue;
  no: number;
  total: number;
  busy: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const isTrack = cue.kind === 'TRACK';
  const isSection = cue.moment_type === 'SECTION';
  const title = cueTitle(cue);

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg border px-3 py-2',
        isSection
          ? 'border-border bg-[var(--worship-section-bg)]'
          : isTrack
            ? 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]'
            : 'border-dashed border-border',
      )}
    >
      <div className="flex shrink-0 flex-col gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={busy || no === 1}
          onClick={onMoveUp}
          aria-label={`${title}을(를) 위로 옮기기. 현재 ${no}번, 전체 ${total}개`}
        >
          ▲
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={busy || no === total}
          onClick={onMoveDown}
          aria-label={`${title}을(를) 아래로 옮기기. 현재 ${no}번, 전체 ${total}개`}
        >
          ▼
        </Button>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-sm font-medium">
            {no}. {title}
          </span>
          {isTrack ? (
            <>
              {cue.performance_key !== null && <Badge variant="brand">{cue.performance_key}</Badge>}
              {cue.rendition_artist !== null && (
                <span className="text-xs text-muted-foreground">{cue.rendition_artist}</span>
              )}
            </>
          ) : (
            cue.moment_type !== null && (
              <Badge variant="info">{MOMENT_LABELS[cue.moment_type] ?? cue.moment_type}</Badge>
            )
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
    </div>
  );
}
