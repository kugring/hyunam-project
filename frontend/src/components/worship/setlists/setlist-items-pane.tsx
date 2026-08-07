import { useDroppable } from '@dnd-kit/core';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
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
import { EntityMark } from '@/components/worship/entity-mark';
import { SetlistSongLibraryPane } from '@/components/worship/setlists/setlist-song-library-pane';
import {
  formatSetlistDuration,
  formatSetlistDurationSummary,
} from '@/features/worship/format-setlist-duration';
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
}: {
  row: WorkspaceListItem;
  selected: boolean;
  onSelect: (id: string, returnFocusEl: HTMLElement | null) => void;
  rowRefs?: React.MutableRefObject<Map<string, HTMLButtonElement>>;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** 드래그 미리보기 순번. 없으면 확정 sortOrder */
  displayOrder?: number;
  /** 미리보기 중이면 번호를 흐리게 */
  orderProvisional?: boolean;
  /** 고스트 행 — 번호는 오버레이에만 */
  hideOrder?: boolean;
}) {
  const order = displayOrder ?? row.sortOrder;
  return (
    <div className="flex items-stretch">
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
          'flex min-w-0 flex-1 items-center gap-3 border-l-2 px-3 py-3 text-left transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
          'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
          selected
            ? 'border-l-area-worship bg-area-worship-soft/70'
            : 'border-l-transparent hover:bg-area-worship-soft/40 active:bg-area-worship-soft/60',
        )}
        onClick={(e) => onSelect(row.id, e.currentTarget)}
      >
        <span
          className={cn(
            'w-6 shrink-0 text-sm font-medium tabular-nums',
            hideOrder && 'invisible',
            !hideOrder && orderProvisional && 'text-muted-foreground',
            !hideOrder && !orderProvisional && 'text-area-worship-text',
          )}
          aria-hidden={hideOrder || undefined}
          aria-label={
            !hideOrder && orderProvisional ? `미리보기 ${order}번` : undefined
          }
        >
          {order}
        </span>
        <EntityMark label={row.title} className="size-8 rounded-lg text-xs" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{row.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            {row.keyLabel ? (
              <span className="inline-flex rounded-md border border-area-worship/30 bg-area-worship-soft px-1.5 py-0.5 font-semibold tabular-nums text-area-worship-text">
                {row.keyLabel}
              </span>
            ) : null}
            <span className="tabular-nums text-muted-foreground">
              {formatSetlistDuration(row.durationSeconds)}
            </span>
            {row.tempoNote?.trim() ? (
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-muted-foreground">
                템포 {row.tempoNote.trim()}
              </span>
            ) : null}
            {row.repeatNote?.trim() ? (
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-muted-foreground">
                {row.repeatNote.trim()}
              </span>
            ) : null}
          </span>
        </span>
      </button>
      {trailing}
    </div>
  );
}

function OverlayCard({
  data,
  previewOrder,
}: {
  data: DragItemData;
  previewOrder?: number | null;
}) {
  return (
    <div className="flex min-w-[16rem] items-center gap-3 px-4 py-3.5">
      {previewOrder != null ? (
        <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-area-worship-text">
          {previewOrder}
        </span>
      ) : null}
      <EntityMark label={data.title} className="size-8 rounded-lg text-xs shadow-mark" />
      <span className="truncate font-medium">{data.title}</span>
    </div>
  );
}

/** 오버레이는 번호 없이 카드만 — 목록 쪽 연속 번호와 겹치지 않게 */
function OverlayCardWithPreview({ data }: { data: DragItemData }) {
  return <OverlayCard data={data} previewOrder={null} />;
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
    <div className="relative flex min-h-0 flex-1 flex-col">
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
          className="min-h-0 flex-1 overflow-y-auto pb-20"
        >
          <ul className="divide-y divide-border border-b border-border" role="listbox" aria-label="콘티 곡">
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
                        leading={canManage ? handle : undefined}
                        trailing={
                          canManage ? (
                            <div className="flex shrink-0 flex-col justify-center gap-0.5 border-l border-border px-1">
                              <button
                                type="button"
                                aria-label={`${row.title} 위로`}
                                disabled={index === 0}
                                className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent"
                                onClick={() => onMove(row.id, -1)}
                              >
                                <ChevronUp className="size-4" aria-hidden />
                              </button>
                              <button
                                type="button"
                                aria-label={`${row.title} 아래로`}
                                disabled={index === rows.length - 1}
                                className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent"
                                onClick={() => onMove(row.id, 1)}
                              >
                                <ChevronDown className="size-4" aria-hidden />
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

      {/* 레이아웃 흐름 밖 — 나타날 때 목록을 밀지 않는다 */}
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
      renderOverlay={(data) => (
        <OverlayCardWithPreview data={data} />
      )}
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

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-area-worship-soft/40 px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-area-worship-text">
                곡 목록
              </p>
              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-xl font-semibold tabular-nums tracking-tight text-foreground">
                  {rows.length}
                  <span className="ml-0.5 text-sm font-medium text-muted-foreground">곡</span>
                </span>
                <span className="text-sm text-muted-foreground">·</span>
                <span className="text-base font-semibold tabular-nums text-foreground">
                  {formatSetlistDurationSummary(totalDuration, unknownCount)}
                </span>
              </p>
            </div>
            {canManage ? (
              <Button type="button" variant="worship" size="md" className="shadow-raised" onClick={onAdd}>
                <Plus className="size-4" aria-hidden />
                곡 추가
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
