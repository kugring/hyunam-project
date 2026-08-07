import { useDroppable } from '@dnd-kit/core';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import {
  CrossListDnd,
  DropIndicator,
  RemoveDropZone,
  SetlistDroppable,
  SortableItem,
  useCrossListDnd,
  type CrossListInsertEvent,
  type DragItemData,
} from '@/components/dnd';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { SongKeyPill } from '@/components/worship/songs/song-key-pill';
import { SetlistSongLibraryPane } from '@/components/worship/setlists/setlist-song-library-pane';
import {
  formatSetlistDuration,
  formatSetlistDurationSummary,
} from '@/features/worship/format-setlist-duration';
import { songMarkTone } from '@/features/worship/song-visual';
import type { WorkspaceListItem } from '@/features/worship/use-setlist-workspace';
import { cn } from '@/lib/utils';

type SetlistItemsPaneProps = {
  kind: 'praise' | 'choir';
  rows: WorkspaceListItem[];
  selectedId: string | null;
  canManage: boolean;
  totalDuration: number | null | undefined;
  unknownCount: number | null | undefined;
  reorderAnnouncement: string;
  flashId: string | null;
  onSelect: (id: string, returnFocusEl: HTMLElement | null) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onReorder: (
    orderedIds: string[],
    context: { itemId: string; fromIndex: number; toIndex: number },
  ) => void | Promise<void>;
  onInsertFromLibrary: (event: CrossListInsertEvent) => void | Promise<void>;
  onRemoveByDrag: (id: string) => void | Promise<void>;
  onAdd: () => void;
  rowRefs: React.MutableRefObject<Map<string, HTMLButtonElement>>;
};

function SetlistRowBody({
  row,
  selected,
  onSelect,
  rowRefs,
  leading,
  trailing,
  displayOrder,
  orderProvisional,
  hideOrder,
  staggerIndex,
}: {
  row: WorkspaceListItem;
  selected: boolean;
  onSelect: (id: string, returnFocusEl: HTMLElement | null) => void;
  rowRefs?: React.MutableRefObject<Map<string, HTMLButtonElement>>;
  leading?: ReactNode;
  trailing?: ReactNode;
  displayOrder?: number;
  orderProvisional?: boolean;
  hideOrder?: boolean;
  staggerIndex?: number;
}) {
  const order = displayOrder ?? row.sortOrder;
  const mark = (row.title.trim().charAt(0) || '?').toUpperCase();
  const tone = songMarkTone(row.title);

  return (
    <div
      className="worship-item-enter flex items-stretch gap-1 motion-reduce:animate-none"
      style={
        staggerIndex != null
          ? ({ '--stagger-index': Math.min(staggerIndex, 12) } as CSSProperties)
          : undefined
      }
    >
      {leading}
      <button
        type="button"
        role="option"
        aria-selected={selected}
        ref={(el) => {
          if (!rowRefs) return;
          if (el) rowRefs.current.set(row.id, el);
          else rowRefs.current.delete(row.id);
        }}
        className={cn(
          'group relative grid min-w-0 flex-1 grid-cols-[1.25rem_1.75rem_minmax(0,1fr)_2.5rem_3.75rem] items-center gap-x-2 rounded-lg border border-worship-item-border bg-worship-item-bg px-2 py-1.5 text-left',
          'shadow-worship-item transition-[transform,box-shadow,background-color,border-color]',
          'duration-[var(--duration-fast)] ease-[var(--ease-out)]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          selected
            ? 'border-area-worship bg-worship-item-hover-bg ring-2 ring-area-worship/35'
            : 'hover:-translate-y-px hover:border-area-worship/50 hover:bg-worship-item-hover-bg hover:shadow-worship-item-hover active:translate-y-0',
        )}
        onClick={(e) => onSelect(row.id, e.currentTarget)}
      >
        <span
          aria-hidden
          className={cn(
            'absolute inset-y-1 left-0 w-0.5 rounded-full bg-area-worship transition-opacity duration-[var(--duration-fast)]',
            selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          )}
        />
        <span
          className={cn(
            'pl-0.5 text-xs tabular-nums',
            hideOrder && 'invisible',
            !hideOrder && orderProvisional && 'text-muted-foreground',
            !hideOrder && !orderProvisional && 'text-muted-foreground',
          )}
          aria-hidden={hideOrder || undefined}
          aria-label={
            !hideOrder && orderProvisional ? `미리보기 ${order}번` : undefined
          }
        >
          {order}
        </span>
        <span
          aria-hidden
          className={cn(
            'worship-mark inline-flex size-7 items-center justify-center rounded-md text-xs font-bold',
            `worship-mark-${tone}`,
          )}
        >
          {mark}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold tracking-tight">
            {row.title}
          </span>
          {row.tempoNote || row.repeatNote || row.memo ? (
            <span className="block truncate text-[11px] text-muted-foreground">
              {row.tempoNote
                ? `템포 ${row.tempoNote}`
                : row.repeatNote
                  ? `반복 ${row.repeatNote}`
                  : row.memo}
            </span>
          ) : null}
        </span>
        <span className="flex justify-center">
          {row.keyLabel ? (
            <SongKeyPill value={row.keyLabel} size="sm" />
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </span>
        <span className="text-end text-xs tabular-nums text-muted-foreground">
          {formatSetlistDuration(row.durationSeconds)}
        </span>
      </button>
      {trailing}
    </div>
  );
}

function OverlayCard({ data }: { data: DragItemData }) {
  const mark = (data.title.trim().charAt(0) || '?').toUpperCase();
  const tone = songMarkTone(data.title);
  return (
    <div className="flex min-w-[16rem] items-center gap-3 rounded-lg border border-worship-item-border bg-worship-item-bg px-3 py-2.5 shadow-worship-item-hover">
      <span
        aria-hidden
        className={cn(
          'worship-mark inline-flex size-8 items-center justify-center rounded-md text-xs font-bold',
          `worship-mark-${tone}`,
        )}
      >
        {mark}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{data.title}</span>
      {'defaultKey' in data && data.defaultKey ? (
        <SongKeyPill value={data.defaultKey} size="sm" />
      ) : null}
    </div>
  );
}

function SetlistListBody({
  rows,
  selectedId,
  canManage,
  flashId,
  onSelect,
  onMove,
  onAdd,
  rowRefs,
}: Pick<
  SetlistItemsPaneProps,
  | 'rows'
  | 'selectedId'
  | 'canManage'
  | 'flashId'
  | 'onSelect'
  | 'onMove'
  | 'onAdd'
  | 'rowRefs'
>) {
  const {
    insertPreview,
    isDraggingLibrary,
    isDraggingSetlist,
    previewOrders,
    activeData,
  } = useCrossListDnd();
  const { setNodeRef: setEmptyRef } = useDroppable({
    id: 'dnd-setlist-empty',
    data: { type: 'setlist-container' },
    disabled: rows.length > 0,
  });
  const orderProvisional = previewOrders != null;
  const activeSetlistId =
    activeData?.type === 'setlist' ? activeData.itemId : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-worship-surface">
      {rows.length === 0 ? (
        <div ref={setEmptyRef} className="flex flex-1 items-start px-4 py-8">
          <EmptyState
            className="w-full"
            title="빈 콘티입니다"
            description={
              canManage
                ? isDraggingLibrary
                  ? '여기에 놓아 첫 곡을 넣으세요.'
                  : '라이브러리에서 끌어 오거나 곡을 추가하세요.'
                : '아직 등록된 곡이 없습니다.'
            }
            action={
              canManage ? (
                <Button type="button" variant="outline" size="sm" onClick={onAdd}>
                  첫 곡 추가
                </Button>
              ) : undefined
            }
          />
          {isDraggingLibrary ? <DropIndicator visible className="mx-4" /> : null}
        </div>
      ) : (
        <SetlistDroppable
          highlighted={isDraggingLibrary}
          className="min-h-0 flex-1 overflow-y-auto p-1.5 pb-20 sm:p-2"
        >
          <ul className="flex flex-col gap-1" role="listbox" aria-label="콘티 곡">
            {rows.map((row, index) => {
              const selected = row.id === selectedId;
              const showBefore =
                isDraggingLibrary && insertPreview != null && insertPreview.index === index;
              return (
                <SortableItem
                  key={row.id}
                  id={row.id}
                  title={row.title}
                  disabled={!canManage}
                  flash={flashId === row.id}
                >
                  {({ handle }) => (
                    <>
                      <DropIndicator visible={showBefore} />
                      <SetlistRowBody
                        row={row}
                        selected={selected}
                        onSelect={onSelect}
                        rowRefs={rowRefs}
                        displayOrder={previewOrders?.get(row.id)}
                        orderProvisional={orderProvisional}
                        hideOrder={activeSetlistId === row.id}
                        staggerIndex={index}
                        leading={canManage ? handle : undefined}
                        trailing={
                          canManage ? (
                            <div className="flex shrink-0 flex-col justify-center rounded-lg border border-worship-item-border bg-worship-panel shadow-worship-item">
                              <button
                                type="button"
                                aria-label={`${row.title} 위로`}
                                disabled={index === 0}
                                className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent"
                                onClick={() => onMove(row.id, -1)}
                              >
                                <ChevronUp className="size-3.5" aria-hidden />
                              </button>
                              <button
                                type="button"
                                aria-label={`${row.title} 아래로`}
                                disabled={index === rows.length - 1}
                                className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent"
                                onClick={() => onMove(row.id, 1)}
                              >
                                <ChevronDown className="size-3.5" aria-hidden />
                              </button>
                            </div>
                          ) : null
                        }
                      />
                    </>
                  )}
                </SortableItem>
              );
            })}
            <li className="list-none" aria-hidden>
              <DropIndicator
                visible={
                  isDraggingLibrary &&
                  insertPreview != null &&
                  insertPreview.index === rows.length
                }
              />
            </li>
          </ul>
        </SetlistDroppable>
      )}

      <RemoveDropZone active={isDraggingSetlist && canManage} />
    </div>
  );
}

export function SetlistItemsPane({
  kind,
  rows,
  selectedId,
  canManage,
  totalDuration,
  unknownCount,
  reorderAnnouncement,
  flashId,
  onSelect,
  onMove,
  onReorder,
  onInsertFromLibrary,
  onRemoveByDrag,
  onAdd,
  rowRefs,
}: SetlistItemsPaneProps) {
  const presentSongIds = new Set(
    rows.map((row) => row.songId).filter((id): id is string => id != null),
  );
  const itemIds = rows.map((row) => row.id);
  const showLibrary = kind === 'praise';

  return (
    <CrossListDnd
      itemIds={itemIds}
      disabled={!canManage}
      onReorder={onReorder}
      onInsertFromLibrary={onInsertFromLibrary}
      onRemoveByDrag={onRemoveByDrag}
      renderOverlay={(data) => <OverlayCard data={data} />}
    >
      <div
        className={cn(
          'flex h-full min-h-0',
          showLibrary ? 'flex-col md:flex-row' : 'flex-col',
        )}
      >
        {showLibrary ? (
          <div className="min-h-48 w-full shrink-0 md:h-full md:w-72 md:min-h-0">
            <SetlistSongLibraryPane canManage={canManage} presentSongIds={presentSongIds} />
          </div>
        ) : null}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-worship-surface">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-worship-item-border bg-worship-hero px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">곡 목록</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums tracking-tight text-foreground">
                {rows.length}
                <span className="text-sm font-medium text-muted-foreground">곡</span>
                <span className="mx-1.5 text-sm font-normal text-muted-foreground">·</span>
                <span className="text-base font-semibold">
                  {formatSetlistDurationSummary(totalDuration, unknownCount)}
                </span>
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

          <SetlistListBody
            rows={rows}
            selectedId={selectedId}
            canManage={canManage}
            flashId={flashId}
            onSelect={onSelect}
            onMove={onMove}
            onAdd={onAdd}
            rowRefs={rowRefs}
          />
        </div>
      </div>
    </CrossListDnd>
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
