import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Expand, ListMusic, Minimize2, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  findPracticeRoom,
  type PracticeScorePage,
  type PracticeVersionFixture,
} from '@/features/worship/practice-fixtures';
import {
  practiceSongStatusLine,
  practiceVersionSourceLabel,
} from '@/features/worship/practice-labels';
import { practiceFileDownloadUrl } from '@/features/worship/practice-file-url';
import { PageStatus } from '@/components/feedback/page-status';
import { ScoreEmptyState } from '@/components/worship/practice/score-empty-state';
import { ScoreMetaBar } from '@/components/worship/practice/score-meta-bar';
import { ScoreViewer } from '@/components/worship/practice/score-viewer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

type ScoreOverride = {
  source_file_id: string;
  score_mime_type: string;
  score_pages: PracticeScorePage[];
};

export function PracticeRoomPage({ orgKind }: { orgKind: 'PRAISE' | 'CHOIR' }) {
  const { id, practiceRoomId } = useParams();
  const room = findPracticeRoom(practiceRoomId);
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, ScoreOverride>>({});
  const [scoreError, setScoreError] = useState(false);
  const [songsOpen, setSongsOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  const song = useMemo(() => {
    if (!room) return undefined;
    return room.songs.find((s) => s.id === (selectedSongId ?? room.songs[0]?.id));
  }, [room, selectedSongId]);

  const displayVersion = useMemo(() => {
    if (!song?.current_version) return null;
    const override = overrides[song.id];
    if (!override) return song.current_version;
    return {
      ...song.current_version,
      source_file_id: override.source_file_id,
      score_mime_type: override.score_mime_type,
      score_pages: override.score_pages,
    } satisfies PracticeVersionFixture;
  }, [song, overrides]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && focusMode) {
        event.preventDefault();
        setFocusMode(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMode]);

  useEffect(() => {
    if (!focusMode) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [focusMode]);

  if (!room || room.org_kind !== orgKind) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-4 lg:p-6">
        <h1 className="text-2xl font-semibold">연습방을 찾을 수 없습니다</h1>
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
      </div>
    );
  }

  const orgHref =
    orgKind === 'PRAISE' ? `/worship/praises/${id}` : `/worship/choirs/${id}`;

  const hasScore =
    Boolean(displayVersion?.source_file_id) &&
    ((displayVersion?.score_pages.length ?? 0) > 0 ||
      Boolean(practiceFileDownloadUrl(displayVersion?.source_file_id)));

  const downloadUrl =
    practiceFileDownloadUrl(displayVersion?.source_file_id) ??
    displayVersion?.score_pages[0]?.image_url ??
    null;

  function selectSong(nextId: string) {
    setSelectedSongId(nextId);
    setScoreError(false);
    setSongsOpen(false);
  }

  function onFixtureUpload(pages: PracticeScorePage[], mimeType: string) {
    if (!song) return;
    setOverrides((prev) => ({
      ...prev,
      [song.id]: {
        source_file_id: `local-${song.id}`,
        score_mime_type: mimeType,
        score_pages: pages,
      },
    }));
    setScoreError(false);
  }

  function renderScore(immersive: boolean) {
    if (scoreError) {
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-worship-surface px-6 text-center ring-1 ring-worship-item-border">
          <p className="text-base font-medium">악보를 불러오지 못했습니다</p>
          <p className="text-sm text-muted-foreground">잠시 후 다시 시도해 주세요.</p>
          <Button type="button" variant="outline" size="md" onClick={() => setScoreError(false)}>
            다시 시도
          </Button>
        </div>
      );
    }
    if (hasScore && displayVersion) {
      return (
        <ScoreViewer
          title={displayVersion.title_snapshot}
          pages={displayVersion.score_pages}
          mimeType={displayVersion.score_mime_type}
          downloadUrl={downloadUrl}
          className="min-h-0 flex-1"
          immersive={immersive}
        />
      );
    }
    if (displayVersion) {
      return (
        <ScoreEmptyState
          title={displayVersion.title_snapshot}
          onFixtureUpload={onFixtureUpload}
        />
      );
    }
    return <PageStatus status="empty" emptyTitle="곡을 선택하세요" />;
  }

  return (
    <>
      {/* max-w 셸을 쓰지 않음 — 악보가 본문 폭을 거의 전부 사용 */}
      <div
        className={cn(
          'flex h-full min-h-0 flex-1 flex-col gap-2 p-2 sm:p-3 lg:gap-3 lg:p-4',
          focusMode && 'pointer-events-none invisible absolute inset-0 -z-10 h-0 overflow-hidden p-0',
        )}
        aria-hidden={focusMode || undefined}
      >
        <header className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-area-worship-text">
              연습방
            </p>
            <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
              {room.title}
            </h1>
            <p className="truncate text-sm text-muted-foreground">
              {room.org_name} · {room.participants.length}명 · {room.songs.length}곡
            </p>
          </div>
          <Badge variant={room.status === 'OPEN' ? 'success' : 'warning'}>
            {room.status === 'OPEN' ? '열림' : '종료'}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="md"
            className="min-h-11 gap-1.5"
            onClick={() => setSongsOpen(true)}
          >
            <ListMusic />
            <span className="hidden sm:inline">곡 목록</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            className="min-h-11 gap-1.5"
            onClick={() => setSessionOpen(true)}
          >
            <Users />
            <span className="hidden sm:inline">참가자</span>
          </Button>
          <Button
            type="button"
            variant="worship"
            size="md"
            className="min-h-11 gap-1.5"
            onClick={() => setFocusMode(true)}
            disabled={!hasScore}
          >
            <Expand />
            집중 모드
          </Button>
          <Button asChild variant="ghost" size="md" className="min-h-11">
            <Link to={orgHref}>나가기</Link>
          </Button>
        </header>

        {displayVersion ? <ScoreMetaBar version={displayVersion} compact /> : null}

        {song?.has_source_change ? (
          <div className="shrink-0 border-l-4 border-warning-border bg-warning-bg px-3 py-2 text-sm">
            <p className="font-medium text-warning-text">콘티 원본이 바뀌었습니다</p>
            <p className="text-warning-text/90">자동으로 반영하지 않습니다. 확인 후 가져오세요.</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => toast.message('원본 변경 미리보기(연결 예정).')}
              >
                변경 보기
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => toast.success('콘티 변경을 반영했습니다(미리보기).')}
              >
                가져오기
              </Button>
            </div>
          </div>
        ) : null}

        <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {renderScore(false)}
        </section>
      </div>

      <Sheet open={songsOpen} onOpenChange={setSongsOpen}>
        <SheetContent side="left" className="w-[min(100%,22rem)]">
          <SheetHeader>
            <SheetTitle>콘티 곡</SheetTitle>
            <SheetDescription>연습할 곡을 고르세요.</SheetDescription>
          </SheetHeader>
          <ul className="mt-2 flex flex-col gap-1 overflow-y-auto rounded-xl bg-worship-surface p-1.5 ring-1 ring-worship-item-border">
            {room.songs.map((item) => {
              const active = (song?.id ?? room.songs[0]?.id) === item.id;
              const title = item.current_version?.title_snapshot ?? '제목 없음';
              const scoreMissing =
                !overrides[item.id] && !item.current_version?.source_file_id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => selectSong(item.id)}
                    className={cn(
                      'w-full min-h-12 rounded-lg border border-worship-item-border bg-worship-item-bg px-3 py-3 text-left text-sm shadow-worship-item transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                      active
                        ? 'border-area-worship bg-worship-item-hover-bg ring-2 ring-area-worship/35'
                        : 'hover:border-area-worship/50 hover:bg-worship-item-hover-bg',
                    )}
                  >
                    <span className="font-medium">{title}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {practiceSongStatusLine({
                        versionNumber: item.current_version?.version_number ?? 0,
                        scoreMissing,
                        newly_added: item.newly_added,
                        missing_from_setlist: item.missing_from_setlist,
                        has_source_change: item.has_source_change,
                      })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>

      <Sheet open={sessionOpen} onOpenChange={setSessionOpen}>
        <SheetContent side="right" className="w-[min(100%,22rem)]">
          <SheetHeader>
            <SheetTitle>참가자 · 버전</SheetTitle>
            <SheetDescription>연습방 참석자와 선택 곡 버전 이력입니다.</SheetDescription>
          </SheetHeader>
          <div className="mt-2 flex flex-col gap-5 overflow-y-auto">
            <div>
              <h3 className="text-sm font-semibold">참가자</h3>
              <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
                {room.participants.map((p) => (
                  <li key={p.id} className="flex min-h-11 items-center justify-between gap-2 py-2">
                    <span>{p.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {p.presence === 'online' ? '접속' : '자리비움'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold">버전 이력</h3>
              <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
                {(song ? song.versions : []).map((v) => (
                  <li key={v.id} className="flex justify-between gap-2 py-2.5">
                    <span className="tabular-nums">버전 {v.version_number}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {practiceVersionSourceLabel(v.version_source)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => toast.message('중간 합성은 곧 연결됩니다.')}
              >
                중간 합성
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => toast.message('방 종료는 곧 연결됩니다.')}
              >
                방 종료
              </Button>
              <Button asChild variant="ghost" size="md">
                <Link to={orgHref}>조직으로</Link>
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* 집중 모드: 셸·상단·패널을 덮고 악보만 */}
      {focusMode && hasScore && displayVersion ? (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-background"
          role="dialog"
          aria-modal="true"
          aria-label="악보 집중 모드"
        >
          <div className="flex shrink-0 items-center gap-2 px-2 py-1.5 sm:px-3">
            <p className="min-w-0 flex-1 truncate text-sm font-medium">
              {displayVersion.title_snapshot}
              {displayVersion.performance_key
                ? ` · 키 ${displayVersion.performance_key}`
                : ''}
              {displayVersion.tempo_note ? ` · ${displayVersion.tempo_note}` : ''}
            </p>
            <Button
              type="button"
              variant="outline"
              size="md"
              className="min-h-11 gap-1.5"
              onClick={() => setSongsOpen(true)}
            >
              <ListMusic />
              <span className="sr-only sm:not-sr-only sm:inline">곡</span>
            </Button>
            <Button
              type="button"
              variant="worship"
              size="md"
              className="min-h-11 gap-1.5"
              onClick={() => setFocusMode(false)}
            >
              <Minimize2 />
              나가기
            </Button>
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            {renderScore(true)}
          </div>
          <p className="sr-only">
            좌우 가장자리 버튼 또는 화살표 키로 페이지를 넘기고, Esc로 집중 모드를 끝냅니다.
          </p>
        </div>
      ) : null}
    </>
  );
}

export function PraisePracticeRoomPage() {
  return <PracticeRoomPage orgKind="PRAISE" />;
}

export function ChoirPracticeRoomPage() {
  return <PracticeRoomPage orgKind="CHOIR" />;
}
