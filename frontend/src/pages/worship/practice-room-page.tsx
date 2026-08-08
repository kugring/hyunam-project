import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import { PenPicker, ScoreCanvas, PEN_COLORS, type Stroke } from '@/components/worship/score-canvas';
import {
  getPracticeRoom,
  scoreFileUrl,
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
  }, [practiceRoomId]);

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
    <section className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <Link
            to={`/worship/teams/${teamId}`}
            className="text-sm text-muted-foreground hover:underline"
          >
            ← 팀
          </Link>
          <h1 className="mt-1 text-2xl font-bold">연습방</h1>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={room.status === 'OPEN' ? 'success' : 'warning'}>
            {room.status === 'OPEN' ? '진행 중' : '종료'}
          </Badge>
          {/* "지금 몇 페이지요?"를 없애는 토글 */}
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
      </header>

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <nav aria-label="곡 목록" className="flex flex-col gap-2">
          {room.items.map((item) => (
            <SongButton
              key={item.id}
              item={item}
              selected={item.id === selectedId}
              annotated={(strokesByItem.get(item.id) ?? []).length > 0}
              onSelect={() => setSelectedId(item.id)}
            />
          ))}
        </nav>

        <div className="flex flex-col gap-3">
          {selected === null ? (
            <EmptyState title="곡이 없습니다" description="콘티에 곡을 넣고 다시 열어 주세요." />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  <span className="font-medium">{selected.title_snapshot}</span>
                  {selected.performance_key !== null && (
                    <Badge variant="brand" className="ml-2">
                      {selected.performance_key}
                    </Badge>
                  )}
                </p>
                <PenPicker
                  color={color}
                  onChange={setColor}
                  onUndo={undo}
                  canUndo={strokes.length > 0}
                />
              </div>

              <ScoreSurface item={selected} strokes={strokes} color={color} onStroke={addStroke} />
            </>
          )}
        </div>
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
        'min-h-12 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] hover:bg-[var(--worship-item-hover-bg)]',
      )}
    >
      <span className="flex items-baseline gap-2">
        <span className="tabular-nums">{item.sort_order}.</span>
        <span className="font-medium">{item.title_snapshot}</span>
        {annotated && <span aria-hidden="true">✍</span>}
      </span>
      {item.artist_snapshot !== null && (
        <span className="mt-0.5 block text-xs opacity-80">{item.artist_snapshot}</span>
      )}
    </button>
  );
}

function ScoreSurface({
  item,
  strokes,
  color,
  onStroke,
}: {
  item: PracticeRoomItem;
  strokes: Stroke[];
  color: string;
  onStroke: (stroke: Stroke) => void;
}) {
  if (item.source_file_id === null) {
    return (
      <EmptyState
        title="악보가 아직 없습니다"
        description="이 곡에 악보 파일을 올리면 여기서 보고 메모할 수 있습니다."
      />
    );
  }

  return (
    // 흰 악보가 어두운 UI에 직접 닿지 않도록 어두운 매트로 감싼다(워십디자인 §4.4).
    <div className="rounded-xl bg-[var(--worship-wash-strong)] p-3">
      <div className="relative aspect-[1/1.414] w-full overflow-hidden rounded-lg bg-white">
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
