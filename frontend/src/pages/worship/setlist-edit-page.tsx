import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { Field } from '@/components/worship/field';
import { Input } from '@/components/ui/input';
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
  addMomentCue,
  addTrackCue,
  addTrackStep,
  deleteCue,
  deleteTrackStep,
  getSetListByPraise,
  listSongs,
  type Cue,
  type SetList,
  type SongListItem,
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
  const [adding, setAdding] = useState<'track' | 'moment' | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((n) => n + 1), []);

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
  }, [praiseId, reloadKey]);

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
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="md" onClick={() => setAdding('track')}>
            곡 넣기
          </Button>
          {/* 곡과 멘트가 한 목록이라 넣는 자리도 같다 */}
          <Button type="button" size="md" variant="outline" onClick={() => setAdding('moment')}>
            멘트·기도 넣기
          </Button>
        </div>
      </header>

      <AddTrackDialog
        open={adding === 'track'}
        onOpenChange={(open) => setAdding(open ? 'track' : null)}
        setListId={state.setList.id}
        context={state.setList.title}
        onAdded={reload}
      />
      <AddMomentDialog
        open={adding === 'moment'}
        onOpenChange={(open) => setAdding(open ? 'moment' : null)}
        setListId={state.setList.id}
        context={state.setList.title}
        onAdded={reload}
      />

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
                setListId={state.setList.id}
                onChanged={applySetList}
                onRemove={async () => {
                  try {
                    await deleteCue(state.setList.id, cue.id);
                    toast.success(`'${cueTitle(cue)}'을(를) 뺐습니다.`);
                    reload();
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : '빼지 못했습니다.');
                  }
                }}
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
  onRemove,
  setListId,
  onChanged,
}: {
  cue: Cue;
  no: number;
  total: number;
  busy: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  setListId: string;
  onChanged: (next: SetList) => void;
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
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={onRemove}
            aria-label={`${title} 빼기`}
          >
            빼기
          </Button>
        </div>

        {/* 진행표는 곡에만 붙는다. 멘트에는 구간이 없다. */}
        {isTrack && (
          <TrackStepEditor
            cue={cue}
            setListId={setListId}
            busy={busy}
            onChanged={onChanged}
          />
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

/**
 * 콘티에 곡 넣기.
 *
 * 곡을 **검색해서** 고른다. 목록에서 스크롤로 찾게 하면 곡이 수백 개가 됐을 때 못 쓴다.
 * 검색은 별칭까지 매칭하므로 "주 나의 모든 것"으로 쳐도 "약할 때 강함되시네"가 나온다.
 *
 * 연주키는 여기서 받는다. 출처본 원키와 다를 수 있고, **이번 예배에서 무슨 키로 하는지**가
 * 콘티가 답해야 할 질문이다(재설계 D-7).
 */
function AddTrackDialog({
  open,
  onOpenChange,
  setListId,
  context,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  setListId: string;
  context: string;
  onAdded: () => void;
}) {
  const [query, setQuery] = useState('');
  const [songs, setSongs] = useState<SongListItem[]>([]);
  const [picked, setPicked] = useState<SongListItem | null>(null);
  const [key, setKey] = useState('');

  useEffect(() => {
    if (open) {
      setQuery('');
      setPicked(null);
      setKey('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listSongs({ q: query }, { signal: controller.signal })
        .then((response) => setSongs(response.data.items))
        .catch(() => {
          if (!controller.signal.aborted) setSongs([]);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context={context}
      title="곡 넣기"
      description="맨 뒤에 붙습니다. 순서는 넣고 나서 위·아래로 옮깁니다."
      submitLabel="넣기"
      onSubmit={async () => {
        if (picked === null) throw new Error('곡을 골라 주세요.');
        await addTrackCue(setListId, {
          song_id: picked.id,
          performance_key: key.trim() === '' ? null : key.trim(),
        });
        toast.success(`'${picked.primary_title}'을(를) 넣었습니다.`);
        onOpenChange(false);
        onAdded();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="곡 찾기" hint="다른 이름으로 찾아도 같은 곡이 나옵니다.">
          {(id) => (
            <Input
              id={id}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="제목 · 별칭 · 아티스트"
              autoFocus
            />
          )}
        </Field>

        {/* radiogroup/radio role은 방향키·roving tabindex가 따라오지 않아
            안내와 조작이 어긋난다. 목록은 목록으로 두고 선택은 aria-pressed로. */}
        <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto" aria-label="곡">
          {songs.length === 0 && (
            <li className="text-sm text-muted-foreground">검색 결과가 없습니다.</li>
          )}
          {songs.map((song) => (
            <li key={song.id}>
              <button
                type="button"
                aria-pressed={picked?.id === song.id}
                onClick={() => setPicked(song)}
                className={cn(
                  'flex w-full flex-wrap items-baseline gap-2 rounded-lg border px-3 py-2 text-left text-sm',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  picked?.id === song.id
                    ? 'border-primary bg-primary/10'
                    : 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
                )}
              >
                <span className="font-medium">{song.primary_title}</span>
                {song.primary_artist !== null && (
                  <span className="text-xs text-muted-foreground">{song.primary_artist}</span>
                )}
                {song.matched_alias !== null && (
                  <span className="text-xs text-muted-foreground">
                    별칭 “{song.matched_alias}”
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>

        <Field label="이번 연주키" optional hint="출처본 원키와 달라도 됩니다. 이번 예배에서 쓰는 키입니다.">
          {(id) => (
            <Input
              id={id}
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="예: D"
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}

const MOMENT_OPTIONS = [
  { value: 'SPEECH', label: '멘트' },
  { value: 'PRAYER', label: '기도' },
  { value: 'SHARING', label: '나눔' },
  { value: 'SCRIPTURE', label: '말씀' },
  { value: 'SECTION', label: '구역 구분' },
  { value: 'FREE', label: '자유' },
] as const;

/** 곡 사이에 끼우는 순서. 곡과 한 목록이라 넣고 나면 같이 정렬된다. */
function AddMomentDialog({
  open,
  onOpenChange,
  setListId,
  context,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  setListId: string;
  context: string;
  onAdded: () => void;
}) {
  const [type, setType] = useState<string>('SPEECH');
  const [content, setContent] = useState('');

  useEffect(() => {
    if (open) {
      setType('SPEECH');
      setContent('');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context={context}
      title="멘트·기도 넣기"
      description="곡과 같은 목록에 들어가 순서를 함께 잡습니다."
      submitLabel="넣기"
      onSubmit={async () => {
        await addMomentCue(setListId, {
          moment_type: type,
          content: content.trim() === '' ? null : content.trim(),
        });
        toast.success('순서를 넣었습니다.');
        onOpenChange(false);
        onAdded();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="종류">
          {(id) => (
          <select
            id={id}
            value={type}
            onChange={(event) => setType(event.target.value)}
            className={cn(
              'h-10 w-full rounded-md border border-input bg-background px-3 text-sm',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            )}
          >
            {MOMENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          )}
        </Field>
        <Field label="내용" optional>
          {(id) => (
            <Input
              id={id}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="예: 대표 기도 — 지혜"
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}

/**
 * 곡 안의 진행표.
 *
 * "INTRO ×1 → A ×1 → B ×2" 같은 줄이다. 연습 때 "몇 번 반복하죠?"를 없애는 게 목적이라
 * **한 줄 추가가 두 번 클릭 안에** 끝나야 한다 — 모달을 띄우면 대여섯 줄 넣는 데 지친다.
 *
 * 쓰기 응답이 콘티 전체라 그대로 상위 상태에 밀어 넣는다. 합계·미정 개수가 같이 바뀐다.
 */
function TrackStepEditor({
  cue,
  setListId,
  busy,
  onChanged,
}: {
  cue: Cue;
  setListId: string;
  busy: boolean;
  onChanged: (next: SetList) => void;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [repeat, setRepeat] = useState('1');

  async function add() {
    const text = label.trim();
    if (text === '') return;
    try {
      const next = await addTrackStep(setListId, cue.id, {
        label: text,
        repeat_count: Math.max(1, Number(repeat) || 1),
      });
      onChanged(next.data);
      setLabel('');
      setRepeat('1');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '넣지 못했습니다.');
    }
  }

  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {cue.track_steps.length === 0 ? (
          <span className="text-muted-foreground">진행표 없음</span>
        ) : (
          <ol className="flex flex-wrap items-center gap-1">
            {cue.track_steps.map((step, index) => (
              <li key={step.id} className="flex items-center gap-1">
                {index > 0 && <span aria-hidden="true">→</span>}
                <span className="rounded border border-[var(--worship-item-border)] px-1.5 py-0.5">
                  {formatTrackStep(step)}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`${formatTrackStep(step)} 줄 빼기`}
                  className="text-muted-foreground hover:text-destructive-text"
                  onClick={async () => {
                    try {
                      const next = await deleteTrackStep(setListId, cue.id, step.id);
                      onChanged(next.data);
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : '빼지 못했습니다.');
                    }
                  }}
                >
                  ✕
                </button>
              </li>
            ))}
          </ol>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          {open ? '닫기' : '진행표 추가'}
        </Button>
      </div>

      {open && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div className="min-w-32">
            <label htmlFor={`step-label-${cue.id}`} className="mb-1 block text-xs">
              구간
            </label>
            <Input
              id={`step-label-${cue.id}`}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="예: 간주"
              // 여러 줄을 연달아 넣으므로 Enter로 바로 추가하고 입력칸은 비운다.
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void add();
                }
              }}
            />
          </div>
          <div className="w-20">
            <label htmlFor={`step-repeat-${cue.id}`} className="mb-1 block text-xs">
              반복
            </label>
            <Input
              id={`step-repeat-${cue.id}`}
              inputMode="numeric"
              value={repeat}
              onChange={(event) => setRepeat(event.target.value)}
            />
          </div>
          <Button type="button" size="md" onClick={() => void add()} disabled={label.trim() === ''}>
            넣기
          </Button>
        </div>
      )}
    </div>
  );
}
