import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ScoreViewerPage = {
  page_number: number;
  image_url: string;
};

export type ScoreViewerProps = {
  title: string;
  pages: ScoreViewerPage[];
  mimeType?: string | null;
  downloadUrl?: string | null;
  className?: string;
  /** 상단 줌 툴바 숨기고 좌우 넘김만 (집중 모드) */
  immersive?: boolean;
  onPageChange?: (pageNumber: number) => void;
};

const ZOOM_STEPS = [0.6, 0.75, 0.9, 1, 1.25, 1.5, 2] as const;

/**
 * ScoreViewer — 원본 악보 읽기 전용. 악보 영역을 최대한 채운다.
 */
export function ScoreViewer({
  title,
  pages,
  mimeType,
  downloadUrl,
  className,
  immersive = false,
  onPageChange,
}: ScoreViewerProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(true);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const viewportRef = useRef<HTMLDivElement>(null);

  const pageCount = pages.length;
  const current = pages[pageIndex];
  const isPdf = Boolean(mimeType?.includes('pdf') && downloadUrl && pageCount === 0);
  const canPrev = pageIndex > 0 && !isPdf;
  const canNext = pageIndex < pageCount - 1 && !isPdf;

  useEffect(() => {
    setPageIndex(0);
    setFit(true);
    setZoom(1);
    setLoadState(pageCount > 0 || isPdf ? 'loading' : 'ready');
  }, [title, pageCount, isPdf, downloadUrl]);

  useEffect(() => {
    if (current) onPageChange?.(current.page_number);
  }, [current, onPageChange]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'ArrowLeft' && canPrev) {
        event.preventDefault();
        setPageIndex((i) => Math.max(0, i - 1));
      }
      if (event.key === 'ArrowRight' && canNext) {
        event.preventDefault();
        setPageIndex((i) => Math.min(pageCount - 1, i + 1));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canPrev, canNext, pageCount]);

  function goPage(next: number) {
    if (pageCount === 0) return;
    setPageIndex(Math.max(0, Math.min(pageCount - 1, next)));
  }

  function zoomBy(delta: number) {
    setFit(false);
    setZoom((prev) => {
      const idx = ZOOM_STEPS.findIndex((step) => step >= prev - 0.001);
      const base = idx === -1 ? ZOOM_STEPS.length - 1 : idx;
      return ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, base + delta))] ?? prev;
    });
  }

  return (
    <div
      className={cn(
        'relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-worship-surface',
        !immersive && 'rounded-2xl ring-1 ring-worship-item-border',
        className,
      )}
    >
      {!immersive ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-worship-item-border bg-worship-panel px-2 py-1.5 sm:px-3">
          <span className="min-w-[4.5rem] text-center text-sm font-medium tabular-nums">
            {isPdf ? 'PDF' : pageCount > 0 ? `${pageIndex + 1} / ${pageCount}` : '—'}
          </span>
          <div className="mx-0.5 h-5 w-px bg-border" aria-hidden />
          <Button
            type="button"
            variant="outline"
            size="md"
            className="min-h-11 min-w-11 px-3"
            onClick={() => zoomBy(-1)}
            aria-label="축소"
            disabled={isPdf}
          >
            <Minus />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            className="min-h-11 min-w-11 px-3"
            onClick={() => zoomBy(1)}
            aria-label="확대"
            disabled={isPdf}
          >
            <Plus />
          </Button>
          <Button
            type="button"
            variant={fit ? 'worship' : 'outline'}
            size="md"
            className="min-h-11 gap-1.5 px-3"
            onClick={() => {
              setFit(true);
              setZoom(1);
            }}
            aria-pressed={fit}
            disabled={isPdf}
          >
            <Maximize2 />
            <span className="hidden sm:inline">화면 맞춤</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="md"
            className="min-h-11 min-w-11 px-3"
            onClick={() => {
              setFit(true);
              setZoom(1);
              setPageIndex(0);
              viewportRef.current?.scrollTo({ top: 0, left: 0 });
            }}
            aria-label="보기 초기화"
          >
            <RotateCcw />
          </Button>
          {!fit && !isPdf ? (
            <span className="ml-auto text-xs tabular-nums text-muted-foreground">
              {Math.round(zoom * 100)}%
            </span>
          ) : (
            <span className="ml-auto truncate text-xs text-muted-foreground">{title}</span>
          )}
        </div>
      ) : null}

      <div
        ref={viewportRef}
        className={cn(
          'relative min-h-0 flex-1 overflow-auto overscroll-contain touch-pan-x touch-pan-y',
          'bg-[color-mix(in_oklab,var(--color-worship-surface)_92%,black)]',
          immersive ? 'min-h-[calc(100dvh-3.25rem)]' : 'min-h-[min(70dvh,640px)]',
        )}
        role="img"
        aria-label={`${title} 악보${current ? ` ${current.page_number}쪽` : ''}`}
      >
        {loadState === 'loading' && !isPdf ? (
          <div className="absolute inset-0 z-[1] flex items-center justify-center text-sm text-muted-foreground">
            악보 불러오는 중…
          </div>
        ) : null}

        {loadState === 'error' ? (
          <div className="absolute inset-0 z-[1] flex flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="text-base font-medium text-foreground">악보를 표시하지 못했습니다</p>
            <p className="text-sm text-muted-foreground">
              네트워크나 권한을 확인한 뒤 다시 시도해 주세요.
            </p>
            {downloadUrl ? (
              <Button asChild variant="outline" size="md">
                <a href={downloadUrl} download>
                  원본 내려받기
                </a>
              </Button>
            ) : null}
          </div>
        ) : null}

        {isPdf && downloadUrl ? (
          <iframe
            title={`${title} PDF`}
            src={downloadUrl}
            className="h-full min-h-[50vh] w-full border-0 bg-white"
            onLoad={() => setLoadState('ready')}
          />
        ) : null}

        {current && !isPdf ? (
          <div
            className={cn(
              'flex w-full justify-center',
              fit
                ? 'h-full min-h-[inherit] items-center px-12 py-2 sm:px-14'
                : 'items-start px-12 py-3 sm:px-14',
            )}
          >
            <img
              key={current.image_url}
              src={current.image_url}
              alt={`${title} ${current.page_number}쪽`}
              draggable={false}
              onLoad={() => setLoadState('ready')}
              onError={() => setLoadState('error')}
              className={cn(
                'select-none bg-white shadow-raised ring-1 ring-border/60',
                fit &&
                  (immersive
                    ? 'max-h-[calc(100dvh-3.5rem)] max-w-[calc(100vw-6.5rem)] object-contain'
                    : 'max-h-[calc(100dvh-13rem)] max-w-[calc(100vw-7.5rem)] object-contain'),
                !fit && 'h-auto max-w-none',
              )}
              style={fit ? undefined : { width: `${Math.round(zoom * 100)}%` }}
            />
          </div>
        ) : null}

        {!isPdf && pageCount > 1 ? (
          <>
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => goPage(pageIndex - 1)}
              aria-label="이전 페이지"
              className={cn(
                'absolute top-1/2 left-1 z-20 flex h-[min(56vh,420px)] w-12 -translate-y-1/2 items-center justify-center rounded-r-2xl sm:w-14',
                'bg-foreground/60 text-background shadow-raised backdrop-blur-sm',
                'transition-opacity duration-[var(--duration-fast)]',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                canPrev
                  ? 'opacity-95 hover:opacity-100 active:scale-[0.98]'
                  : 'pointer-events-none opacity-25',
              )}
            >
              <ChevronLeft className="size-8 sm:size-10" strokeWidth={2.25} />
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => goPage(pageIndex + 1)}
              aria-label="다음 페이지"
              className={cn(
                'absolute top-1/2 right-1 z-20 flex h-[min(56vh,420px)] w-12 -translate-y-1/2 items-center justify-center rounded-l-2xl sm:w-14',
                'bg-foreground/60 text-background shadow-raised backdrop-blur-sm',
                'transition-opacity duration-[var(--duration-fast)]',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                canNext
                  ? 'opacity-95 hover:opacity-100 active:scale-[0.98]'
                  : 'pointer-events-none opacity-25',
              )}
            >
              <ChevronRight className="size-8 sm:size-10" strokeWidth={2.25} />
            </button>
          </>
        ) : null}

        {immersive && pageCount > 0 ? (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-full bg-foreground/70 px-3 py-1 text-sm font-medium tabular-nums text-background">
            {pageIndex + 1} / {pageCount}
          </div>
        ) : null}
      </div>
    </div>
  );
}
