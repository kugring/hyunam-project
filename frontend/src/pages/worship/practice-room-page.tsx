import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { findPracticeRoom } from '@/features/worship/practice-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/utils';
import { WorshipPage } from '@/pages/worship/worship-layout';

type Tool = 'pen' | 'eraser' | 'note';

export function PracticeRoomPage({ orgKind }: { orgKind: 'PRAISE' | 'CHOIR' }) {
  const { id, practiceRoomId } = useParams();
  const room = findPracticeRoom(practiceRoomId);
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [penWidth, setPenWidth] = useState(3);

  const song = useMemo(() => {
    if (!room) return undefined;
    return room.songs.find((s) => s.id === (selectedSongId ?? room.songs[0]?.id));
  }, [room, selectedSongId]);

  if (!room || room.org_kind !== orgKind) {
    return (
      <WorshipPage title="연습방을 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 연습방입니다"
          emptyAction={
            <Button asChild>
              <Link to={orgKind === 'PRAISE' ? `/worship/praises/${id}` : `/worship/choirs/${id}`}>
                조직으로
              </Link>
            </Button>
          }
        />
      </WorshipPage>
    );
  }

  const orgHref =
    orgKind === 'PRAISE' ? `/worship/praises/${id}` : `/worship/choirs/${id}`;

  return (
    <WorshipPage
      title={room.title}
      description={`${room.org_name} · 상태 ${room.status === 'OPEN' ? '열림' : '종료'} · 실시간은 P8`}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => toast.message('중간 합성 요청은 P7/P8에서 연결합니다.')}
          >
            중간 합성
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => toast.message('방 종료·최종 합성은 P7에서 연결합니다.')}
          >
            방 종료
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)_200px]">
        <aside className="flex flex-col gap-3 border-r border-border pr-0 lg:pr-4">
          <h2 className="text-sm font-semibold">콘티 곡</h2>
          <ul className="divide-y divide-border border-y border-border">
            {room.songs.map((item) => {
              const active = (song?.id ?? room.songs[0]?.id) === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedSongId(item.id)}
                    className={cn(
                      'w-full px-2 py-2.5 text-left text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                      'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
                      active
                        ? 'bg-secondary text-secondary-foreground'
                        : 'hover:bg-muted/40 active:bg-muted/60',
                    )}
                  >
                    <span className="font-medium">{item.title}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                      v{item.current_version}
                      {item.has_source_change ? ' · 원본 변경' : ''}
                      {item.newly_added ? ' · 새 곡' : ''}
                      {item.missing_from_setlist ? ' · 빠진 곡' : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="flex min-h-[420px] flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton active={tool === 'pen'} onClick={() => setTool('pen')} label="펜" />
            <ToolButton active={tool === 'eraser'} onClick={() => setTool('eraser')} label="지우개" />
            <ToolButton active={tool === 'note'} onClick={() => setTool('note')} label="메모" />
            <label className="ml-2 flex items-center gap-2 text-sm text-muted-foreground">
              굵기
              <input
                type="range"
                min={1}
                max={12}
                value={penWidth}
                onChange={(e) => setPenWidth(Number(e.target.value))}
                aria-label="펜 굵기"
                className="accent-primary"
              />
              <span className="tabular-nums text-foreground">{penWidth}</span>
            </label>
          </div>

          <EmptyState
            className="min-h-[280px] flex-1 justify-center"
            title={song?.title ?? '곡 선택'}
            description={`악보 캔버스 자리 · 주석은 PracticeItemVersion에 저장. 도구: ${tool} · 굵기 ${penWidth} · cursor/presence는 P8`}
          />

          {song?.has_source_change ? (
            <div className="border-l-4 border-warning-border bg-warning-bg px-4 py-3 text-sm">
              <p className="font-medium text-warning-text">원본 콘티 변경이 있습니다</p>
              <p className="mt-1 text-warning-text/90">
                자동 반영하지 않습니다. 미리보기 후 명시적으로 가져오세요.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => toast.message('원본 변경 diff 미리보기(fixture).')}
                >
                  diff 보기
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => toast.success('원본 변경을 가져왔습니다(미리보기).')}
                >
                  가져오기
                </Button>
              </div>
            </div>
          ) : null}
        </section>

        <aside className="flex flex-col gap-6">
          <div>
            <h2 className="text-sm font-semibold">참가자</h2>
            <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
              {room.participants.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                  <span>{p.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {p.presence === 'online' ? '접속' : '자리비움'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">버전 이력</h2>
            <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
              {(song ? room.versions : []).map((v) => (
                <li key={v.version} className="flex justify-between gap-2 py-2">
                  <span className="tabular-nums">v{v.version}</span>
                  <span className="text-xs text-muted-foreground">{v.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to={orgHref}>조직으로</Link>
          </Button>
        </aside>
      </div>
    </WorshipPage>
  );
}

function ToolButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  if (active) {
    return (
      <Button type="button" size="md" variant="primary" onClick={onClick}>
        {label}
      </Button>
    );
  }
  return (
    <Button type="button" size="sm" variant="outline" onClick={onClick}>
      {label}
    </Button>
  );
}

export function PraisePracticeRoomPage() {
  return <PracticeRoomPage orgKind="PRAISE" />;
}

export function ChoirPracticeRoomPage() {
  return <PracticeRoomPage orgKind="CHOIR" />;
}
