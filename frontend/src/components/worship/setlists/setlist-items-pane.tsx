import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatSetlistDuration,
  formatSetlistDurationSummary,
} from '@/features/worship/format-setlist-duration';
import type { WorkspaceListItem } from '@/features/worship/use-setlist-workspace';
import { cn } from '@/lib/utils';

type SetlistItemsPaneProps = {
  rows: WorkspaceListItem[];
  selectedId: string | null;
  canManage: boolean;
  totalDuration: number | null | undefined;
  unknownCount: number | null | undefined;
  reorderAnnouncement: string;
  onSelect: (id: string, returnFocusEl: HTMLElement | null) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onAdd: () => void;
  rowRefs: React.MutableRefObject<Map<string, HTMLButtonElement>>;
};

export function SetlistItemsPane({
  rows,
  selectedId,
  canManage,
  totalDuration,
  unknownCount,
  reorderAnnouncement,
  onSelect,
  onMove,
  onAdd,
  rowRefs,
}: SetlistItemsPaneProps) {
  const listRef = useRef<HTMLUListElement>(null);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">곡 목록</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {rows.length}곡 · {formatSetlistDurationSummary(totalDuration, unknownCount)}
          </p>
        </div>
        {canManage ? (
          <Button type="button" variant="outline" size="sm" onClick={onAdd}>
            <Plus className="size-4" aria-hidden />
            추가
          </Button>
        ) : null}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {reorderAnnouncement}
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-1 items-start px-4 py-8">
          <EmptyState
            className="w-full"
            title="빈 콘티입니다"
            description={
              canManage ? '곡을 추가해 순서를 잡아 보세요.' : '아직 등록된 곡이 없습니다.'
            }
            action={
              canManage ? (
                <Button type="button" variant="outline" size="sm" onClick={onAdd}>
                  첫 곡 추가
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <ul ref={listRef} className="divide-y divide-border border-b border-border" role="listbox" aria-label="콘티 곡">
          {rows.map((row, index) => {
            const selected = row.id === selectedId;
            return (
              <li key={row.id} className="flex items-stretch">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  ref={(el) => {
                    if (el) rowRefs.current.set(row.id, el);
                    else rowRefs.current.delete(row.id);
                  }}
                  className={cn(
                    'flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                    'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
                    selected ? 'bg-accent/40' : 'hover:bg-muted/40 active:bg-muted/60',
                  )}
                  onClick={(e) => onSelect(row.id, e.currentTarget)}
                >
                  <span className="w-6 shrink-0 text-sm tabular-nums text-muted-foreground">
                    {row.sortOrder}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{row.title}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                      {row.keyLabel ? <span>Key {row.keyLabel}</span> : null}
                      <span className="tabular-nums">{formatSetlistDuration(row.durationSeconds)}</span>
                      {row.memo ? <span className="truncate">{row.memo}</span> : null}
                    </span>
                  </span>
                </button>
                {canManage ? (
                  <div className="flex shrink-0 flex-col justify-center gap-0.5 border-l border-border px-1">
                    <button
                      type="button"
                      aria-label={`${row.title} 위로`}
                      disabled={index === 0}
                      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent"
                      onClick={() => onMove(row.id, -1)}
                    >
                      <ChevronUp className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label={`${row.title} 아래로`}
                      disabled={index === rows.length - 1}
                      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent"
                      onClick={() => onMove(row.id, 1)}
                    >
                      <ChevronDown className="size-4" aria-hidden />
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** 본문 로딩 스켈레톤 — 실제 행 높이(≈64px)에 맞춤. */
export function SetlistItemsSkeleton() {
  return (
    <div className="flex flex-col" aria-busy="true" aria-live="polite">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-3 w-40" />
        </div>
        <Skeleton className="h-8 w-16" />
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex h-16 items-center gap-3 border-b border-border px-4">
          <Skeleton className="h-4 w-4" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}
