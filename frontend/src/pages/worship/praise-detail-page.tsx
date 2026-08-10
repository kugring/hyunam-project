import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  openPracticeRoom,
  setPraiseWord,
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
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((n) => n + 1), []);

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
  }, [praiseId, reloadKey]);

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

      <WordPanel praise={praise} onSaved={reload} />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <SetListPanel setList={setList} teamId={teamId} praiseId={praiseId} onChanged={reload} />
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

/**
 * 주제·말씀.
 *
 * 쓰기 권한이 이 화면에서 유일하게 **인도자가 아닌 사람에게도 열려 있는 곳**이다.
 * 목사님(직책 레벨 90+)이 먼저 올리고 인도자가 다듬는 흐름을 서버가 양쪽 다 받는다.
 * 그래서 버튼을 역할로 숨기지 않고, 권한 판정은 서버 응답에 맡긴다.
 */
function WordPanel({ praise, onSaved }: { praise: Praise; onSaved: () => void }) {
  const missing = praise.theme === null && praise.scripture_reference === null;
  const [editing, setEditing] = useState(false);
  return (
    <Panel
      title="주제 · 말씀"
      action={
        <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
          {missing ? '입력' : '수정'}
        </Button>
      }
    >
      <WordDialog
        open={editing}
        onOpenChange={setEditing}
        praise={praise}
        onSaved={() => {
          setEditing(false);
          onSaved();
        }}
      />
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
  onChanged,
}: {
  setList: SetList | null;
  teamId: string;
  praiseId: string;
  onChanged: () => void;
}) {
  const edit = (
    <div className="flex flex-wrap gap-2">
      <PracticeRoomAction setList={setList} teamId={teamId} onOpened={onChanged} />
      <Button asChild size="sm" variant="outline">
        <Link to={`/worship/teams/${teamId}/praises/${praiseId}/setlist`}>편집</Link>
      </Button>
    </div>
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

function WordDialog({
  open,
  onOpenChange,
  praise,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  praise: Praise;
  onSaved: () => void;
}) {
  const [theme, setTheme] = useState('');
  const [scripture, setScripture] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setTheme(praise.theme ?? '');
      setScripture(praise.scripture_reference ?? '');
      setNote(praise.sermon_note ?? '');
    }
  }, [open, praise]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="주제 · 말씀"
      description="콘티를 짤 때 이걸 보고 곡을 고릅니다. 목사님도 인도자도 쓸 수 있습니다."
      onSubmit={async () => {
        // 빈 칸은 지운 것으로 본다. 빈 문자열을 그대로 보내면 "주제가 ''"라는
        // 애매한 상태가 남아 화면이 '미정'으로 못 읽는다.
        await setPraiseWord(praise.id, {
          theme: theme.trim() === '' ? null : theme.trim(),
          scripture_reference: scripture.trim() === '' ? null : scripture.trim(),
          sermon_note: note.trim() === '' ? null : note.trim(),
        });
        toast.success('주제·말씀을 저장했습니다.');
        onSaved();
      }}
    >
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="praise-theme" className="mb-1 block text-sm font-medium">
            주제
          </label>
          <Input
            id="praise-theme"
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
            placeholder="예: 은혜"
            autoFocus
          />
        </div>
        <div>
          <label htmlFor="praise-scripture" className="mb-1 block text-sm font-medium">
            본문
          </label>
          <Input
            id="praise-scripture"
            value={scripture}
            onChange={(event) => setScripture(event.target.value)}
            placeholder="예: 롬 5:8"
          />
        </div>
        <div>
          <label htmlFor="praise-note" className="mb-1 block text-sm font-medium">
            나눔 <span className="font-normal text-muted-foreground">(선택)</span>
          </label>
          <Textarea
            id="praise-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            placeholder="설교 흐름이나 팀에 전할 말"
          />
        </div>
      </div>
    </FormDialog>
  );
}

/**
 * 연습방 진입·열기.
 *
 * 연습방으로 가는 **유일한 길**이다. W-14까지는 라우트만 있고 아무 화면도 링크하지
 * 않아 URL을 직접 쳐야만 들어갈 수 있었다.
 *
 * 방이 열려 있으면 누구나 들어가고, 없으면 인도자가 연다. 곡이 없는 콘티로는 열 수
 * 없다 — 서버도 거절하지만 여기서 먼저 막아 헛클릭을 없앤다.
 */
function PracticeRoomAction({
  setList,
  teamId,
  onOpened,
}: {
  setList: SetList | null;
  teamId: string;
  onOpened: () => void;
}) {
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);

  if (setList === null) return null;

  if (setList.open_practice_room_id !== null) {
    return (
      <Button asChild size="sm" variant="secondary">
        <Link to={`/worship/teams/${teamId}/practice/${setList.open_practice_room_id}`}>
          연습방 들어가기
        </Link>
      </Button>
    );
  }

  const hasTrack = setList.cues.some((cue) => cue.kind === 'TRACK');
  if (!hasTrack) return null;

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={opening}
      onClick={async () => {
        setOpening(true);
        try {
          const room = await openPracticeRoom({ set_list_id: setList.id });
          toast.success('연습방을 열었습니다.');
          onOpened();
          navigate(`/worship/teams/${teamId}/practice/${room.data.id}`);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '연습방을 열지 못했습니다.');
          setOpening(false);
        }
      }}
    >
      {opening ? '여는 중…' : '연습방 열기'}
    </Button>
  );
}
