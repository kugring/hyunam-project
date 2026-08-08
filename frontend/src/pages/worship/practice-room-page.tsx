import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { PenPicker, ScoreCanvas, PEN_COLORS, type Stroke } from '@/components/worship/score-canvas';
import { formatSeoulDateTime } from '@/features/worship/d-day';
import {
  usePracticeSocket,
  type PracticeParticipant,
} from '@/features/worship/use-practice-socket';
import { createPracticeManualVersion, uploadFile } from '@/lib/api/resources/files';
import {
  createPracticeComment,
  getPracticeRoom,
  listPracticeComments,
  scoreFileUrl,
  type PracticeComment,
  type PracticeRoom,
  type PracticeRoomItem,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; room: PracticeRoom };

/**
 * 연습방.
 *
 * 악보는 서버가 페이지 이미지로 렌더한 것을 `<img>`로 받는다 —
 * pdf.js 번들(1MB+)을 태블릿에 싣지 않고, 페이지 넘김이 즉각적이다(§6).
 *
 * 주석은 흰 악보 위에 겹치는 `<canvas>`다. 실시간 동기화(Socket)는 P8이고
 * 지금은 방에 들어온 사람이 자기 화면에 그리는 것까지 붙인다.
 */
export function WorshipPracticeRoomPage() {
  const { teamId = '', practiceRoomId = '' } = useParams();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [color, setColor] = useState<string>(PEN_COLORS[0].value);
  const [strokesByItem, setStrokesByItem] = useState<Map<string, Stroke[]>>(new Map());
  const [followLeader, setFollowLeader] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  // 나눔은 곡별이지만 소켓은 방 단위라, 들어온 글을 곡 키로 나눠 담는다.
  const [commentsByItem, setCommentsByItem] = useState<Map<string, PracticeComment[]>>(new Map());

  const addComment = useCallback((comment: PracticeComment) => {
    setCommentsByItem((prev) => {
      const next = new Map(prev);
      const list = next.get(comment.practice_room_item_id) ?? [];
      // 내가 쓴 글은 HTTP 응답으로 이미 붙었다. 소켓 echo가 겹치지 않게 id로 거른다.
      if (list.some((item) => item.id === comment.id)) return prev;
      next.set(comment.practice_room_item_id, [...list, comment]);
      return next;
    });
  }, []);

  /*
   * 인도자가 넘기면 따라간다. **팔로우를 켠 사람만** 반영한다 — 껐는데도 화면이
   * 움직이면 자기 파트를 못 본다.
   */
  const applyFollow = useCallback(
    (itemId: string) => {
      if (followLeader) setSelectedId(itemId);
    },
    [followLeader],
  );

  const { participants, connected, broadcastFollow } = usePracticeSocket(
    practiceRoomId,
    addComment,
    applyFollow,
  );

  useEffect(() => {
    const controller = new AbortController();
    getPracticeRoom(practiceRoomId, { signal: controller.signal })
      .then((response) => {
        setState({ kind: 'ready', room: response.data });
        setSelectedId(response.data.items[0]?.id ?? null);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });
    return () => controller.abort();
  }, [practiceRoomId, reloadKey]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="연습방을 불러오지 못했습니다" description={state.message} />;
  }

  const { room } = state;
  const selected = room.items.find((item) => item.id === selectedId) ?? null;
  const strokes = selectedId === null ? [] : (strokesByItem.get(selectedId) ?? []);

  function addStroke(stroke: Stroke) {
    if (selectedId === null) return;
    setStrokesByItem((prev) => {
      const next = new Map(prev);
      next.set(selectedId, [...(next.get(selectedId) ?? []), stroke]);
      return next;
    });
  }

  function undo() {
    if (selectedId === null) return;
    setStrokesByItem((prev) => {
      const next = new Map(prev);
      const list = next.get(selectedId) ?? [];
      next.set(selectedId, list.slice(0, -1));
      return next;
    });
  }

  return (
    /*
     * 연습방은 악보가 주인공이다. 머리글·목록·도구가 화면을 나눠 가지면 정작 볼 것이
     * 좁아진다 — 곡 이동은 위쪽 한 줄 필름스트립으로 접고, 도구는 아래 고정 바에 둔다.
     * 태블릿을 양손으로 들면 엄지가 닿는 자리다(워십디자인 §4.2).
     */
    <section className="flex min-h-[calc(100dvh-4rem)] flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-baseline gap-3">
          <Link
            to={`/worship/teams/${teamId}`}
            className="text-sm text-muted-foreground hover:underline"
          >
            ← 팀
          </Link>
          <h1 className="text-lg font-bold">연습방</h1>
          <Badge variant={room.status === 'OPEN' ? 'success' : 'warning'}>
            {room.status === 'OPEN' ? '진행 중' : '종료'}
          </Badge>
        </div>
        <PresenceBar participants={participants} connected={connected} />
      </header>

      {/* 곡 이동. 세로 목록은 악보 폭을 먹는다 — 가로 한 줄이면 악보가 넓어진다. */}
      <nav aria-label="곡 목록" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {room.items.map((item) => (
          <SongButton
            key={item.id}
            item={item}
            selected={item.id === selectedId}
            annotated={(strokesByItem.get(item.id) ?? []).length > 0}
            onSelect={() => {
              setSelectedId(item.id);
              // 인도자면 방에 알린다. 아니면 서버가 조용히 거절한다.
              broadcastFollow(item.id);
            }}
          />
        ))}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {selected === null ? (
          <EmptyState title="곡이 없습니다" description="콘티에 곡을 넣고 다시 열어 주세요." />
        ) : (
          <>
            <ScoreSurface
              item={selected}
              strokes={strokes}
              color={color}
              onStroke={addStroke}
              onScoreChanged={() => setReloadKey((n) => n + 1)}
            />

            {/*
             * 도구 바. 악보 바로 아래에 붙여 손이 악보에서 멀어지지 않게 한다.
             * 지금 곡·키를 왼쪽에 함께 둬서 "무슨 곡 보고 있더라"를 따로 찾지 않는다.
             */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-panel)] px-4 py-3">
              <p className="flex items-baseline gap-2 text-sm">
                <span className="font-medium">{selected.title_snapshot}</span>
                {selected.performance_key !== null && (
                  <span className="rounded border border-[var(--worship-key-border)] bg-[var(--worship-key-bg)] px-1.5 py-0.5 text-xs text-[var(--worship-key-text)] tabular-nums">
                    {selected.performance_key}
                  </span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <PenPicker
                  color={color}
                  onChange={setColor}
                  onUndo={undo}
                  canUndo={strokes.length > 0}
                />
                {/* "지금 몇 번 곡이요?"를 없애는 토글 */}
                <Button
                  type="button"
                  size="md"
                  variant={followLeader ? 'secondary' : 'outline'}
                  aria-pressed={followLeader}
                  onClick={() => setFollowLeader((value) => !value)}
                >
                  {followLeader ? '인도자 따라가는 중' : '따로 보는 중'}
                </Button>
              </div>
            </div>

            {/* 나눔은 악보 아래에 둔다. 악보를 가리면 연습이 끊긴다. */}
            <CommentPanel
              item={selected}
              comments={commentsByItem.get(selected.id) ?? null}
              onLoaded={(items) =>
                setCommentsByItem((prev) => new Map(prev).set(selected.id, items))
              }
              onCreated={addComment}
            />
          </>
        )}
      </div>
    </section>
  );
}

function SongButton({
  item,
  selected,
  annotated,
  onSelect,
}: {
  item: PracticeRoomItem;
  selected: boolean;
  annotated: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      // 이름을 명시한다. 중첩 span 텍스트에 맡기면 "1.주 은혜임을✍마커스워십"처럼
      // 기호까지 그대로 읽혀 곡을 구분하기 어렵다.
      aria-label={[
        `${item.sort_order}번 ${item.title_snapshot}`,
        item.artist_snapshot,
        annotated ? '메모 있음' : null,
      ]
        .filter((part) => part !== null)
        .join(', ')}
      className={cn(
        // 가로 스트립이라 줄지 않게 폭을 고정한다. 터치 타깃은 48pt 위.
        'flex min-h-14 w-44 shrink-0 flex-col justify-center gap-0.5 rounded-lg border px-3 py-2',
        'text-left text-sm transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] hover:bg-[var(--worship-item-hover-bg)]',
      )}
    >
      <span className="flex items-baseline gap-2">
        {/* 번호가 곡을 부르는 이름이다 — 연습 중엔 "3번 가요"라고 하지 제목을 다 부르지 않는다 */}
        <span className="tabular-nums opacity-70">{item.sort_order}</span>
        <span className="truncate font-medium">{item.title_snapshot}</span>
        {annotated && <span aria-hidden="true">✍</span>}
      </span>
      <span className="flex items-baseline gap-2 text-xs opacity-80">
        {item.artist_snapshot !== null && <span className="truncate">{item.artist_snapshot}</span>}
        {item.performance_key !== null && (
          <span className="ml-auto shrink-0 tabular-nums">{item.performance_key}</span>
        )}
      </span>
    </button>
  );
}

function ScoreSurface({
  item,
  strokes,
  color,
  onStroke,
  onScoreChanged,
}: {
  item: PracticeRoomItem;
  strokes: Stroke[];
  color: string;
  onStroke: (stroke: Stroke) => void;
  onScoreChanged: () => void;
}) {
  if (item.source_file_id === null) {
    return (
      <EmptyState
        title="악보가 아직 없습니다"
        description="올리면 여기서 보고 메모할 수 있습니다. 인도자만 올릴 수 있습니다."
        action={<ScoreSwap item={item} onDone={onScoreChanged} />}
      />
    );
  }

  return (
    /*
     * 흰 악보가 어두운 UI에 직접 닿지 않도록 어두운 매트로 감싼다(워십디자인 §4.4).
     *
     * 높이를 화면에 맞춘다. 폭에 A4 비율을 그대로 걸면 넓은 화면에서 악보가 1300px가
     * 되어 도구 바가 스크롤 밖으로 밀린다 — 연습 중에 스크롤을 찾게 하면 안 된다.
     * 세로를 기준으로 잡고 가로는 비율대로 좁혀 가운데 둔다.
     */
    <div className="flex justify-center rounded-xl bg-[var(--worship-wash-strong)] p-3">
      <div className="relative aspect-[1/1.414] h-[62dvh] max-w-full overflow-hidden rounded-lg bg-white">
        <img
          src={scoreFileUrl(item.source_file_id)}
          alt={`${item.title_snapshot} 악보`}
          className="h-full w-full object-contain"
          // 악보가 없거나 못 읽어도 캔버스는 남아야 한다 — 빈 종이에라도 메모한다.
          onError={(event) => {
            event.currentTarget.style.visibility = 'hidden';
          }}
        />
        <ScoreCanvas strokes={strokes} color={color} onStrokeEnd={onStroke} />
      </div>
    </div>
  );
}

/**
 * 곡별 나눔.
 *
 * 예배 게시판과 다른 표(`PracticeComment`)를 쓴다. 게시판은 콘티를 짜기 전
 * "이 곡 어떨까요"이고 여기는 연습 중 "여기 이렇게 가요"다. 섞이면 예배 상세
 * 게시판에 연습 중 대화가 그대로 뜬다.
 *
 * 곡을 바꾸면 그 곡의 나눔으로 갈아탄다 — 목록이 곡에 매달려 있어야
 * "몇 번째 곡 얘기였지"를 되묻지 않는다.
 */
function PresenceBar({
  participants,
  connected,
}: {
  participants: PracticeParticipant[];
  connected: boolean;
}) {
  if (!connected) {
    // 실시간이 꺼져 있으면 숨기지 않고 그대로 말한다. 빈 명단을 보여 주면
    // "아무도 없다"로 읽혀 더 헷갈린다.
    return <span className="text-sm text-muted-foreground">혼자 보는 중</span>;
  }

  return (
    <p className="flex flex-wrap items-center gap-1.5 text-sm" aria-live="polite">
      <span className="text-muted-foreground">함께 보는 중 {participants.length}명</span>
      {participants.map((person) => (
        <span
          key={person.user_id}
          className="rounded-full border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-2.5 py-0.5 text-xs"
        >
          {person.name ?? '(이름 없음)'}
        </span>
      ))}
    </p>
  );
}

function CommentPanel({
  item,
  comments,
  onLoaded,
  onCreated,
}: {
  item: PracticeRoomItem;
  comments: PracticeComment[] | null;
  onLoaded: (items: PracticeComment[]) => void;
  onCreated: (comment: PracticeComment) => void;
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    // 이미 받아 둔 곡이면 다시 부르지 않는다. 곡을 오가며 매번 재조회하면
    // 소켓으로 들어온 새 글이 응답에 덮여 사라진다.
    if (comments !== null) return;
    const controller = new AbortController();
    listPracticeComments(item.id, { signal: controller.signal })
      .then((response) => onLoaded(response.data.items))
      .catch(() => {
        if (!controller.signal.aborted) onLoaded([]);
      });
    return () => controller.abort();
  }, [item.id, comments, onLoaded]);

  useEffect(() => setDraft(''), [item.id]);

  async function send() {
    const content = draft.trim();
    if (content === '' || sending) return;
    setSending(true);
    try {
      const created = await createPracticeComment(item.id, { content });
      onCreated(created.data);
      setDraft('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '남기지 못했습니다.');
    } finally {
      setSending(false);
    }
  }

  const items = comments ?? [];

  return (
    <section className="rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-panel)] p-4">
      <h2 className="text-sm font-semibold">
        나눔 <span className="font-normal text-muted-foreground">· {item.title_snapshot}</span>
      </h2>

      <ul className="mt-3 flex flex-col gap-2" aria-live="polite">
        {items.length === 0 && (
          <li className="text-sm text-muted-foreground">
            아직 없습니다. 이 곡에서 맞춰야 할 걸 남겨 주세요.
          </li>
        )}
        {items.map((comment) => (
          <li key={comment.id} className="text-sm">
            <span className="font-medium">{comment.author_name ?? '(이름 없음)'}</span>
            <span className="ml-2 text-xs text-muted-foreground">
              {formatSeoulDateTime(comment.created_at)}
            </span>
            <p className="mt-0.5 whitespace-pre-wrap">{comment.content}</p>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-end gap-2">
        <div className="flex-1">
          <label htmlFor="practice-comment" className="sr-only">
            나눔 남기기
          </label>
          <Textarea
            id="practice-comment"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={2}
            placeholder="예: B파트 2회차부터 드럼"
            // 악기 잡은 손으로 치므로 Enter로 보내고 줄바꿈은 Shift+Enter다.
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
        </div>
        <Button type="button" size="md" onClick={() => void send()} disabled={draft.trim() === ''}>
          남기기
        </Button>
      </div>
    </section>
  );
}

/**
 * 연습방에서 악보 올리기·바꿔 끼우기.
 *
 * 두 단계다 — 파일을 올리고, 그 파일을 가리키는 **새 버전**을 붙인다. 버전은 불변이라
 * 기존 것을 고치지 않는다: 주석이 버전에 매달려 있어 덮어쓰면 이전에 단 메모가 어느
 * 악보에 붙은 건지 알 수 없어진다.
 *
 * `current_version_id`가 없으면 붙일 곳이 없다 — 스냅샷이 깨진 상태라 버튼을 숨긴다.
 */
function ScoreSwap({ item, onDone }: { item: PracticeRoomItem; onDone: () => void }) {
  const inputId = `practice-score-${item.id}`;
  const [busy, setBusy] = useState(false);

  if (item.current_version_id === null) return null;

  async function handle(file: File) {
    setBusy(true);
    try {
      const uploaded = await uploadFile(file, { accessScope: 'TEAM_MEMBER' });
      await createPracticeManualVersion(item.id, {
        expected_current_version_id: item.current_version_id!,
        source_file_id: uploaded.data.id,
      });
      toast.success(`'${file.name}'을(를) 올렸습니다.`);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '올리지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <label
        htmlFor={inputId}
        className="inline-flex min-h-12 cursor-pointer items-center rounded-md border border-input px-4 text-sm hover:bg-muted"
      >
        {busy ? '올리는 중…' : '악보 올리기'}
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file !== undefined) void handle(file);
        }}
      />
    </>
  );
}
