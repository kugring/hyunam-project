import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  closestCenter,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createKoreanDndAnnouncements,
  koreanScreenReaderInstructions,
} from '@/components/dnd/korean-announcements';
import { useDndSensors } from '@/components/dnd/sensors';
import {
  dndOverlayLiftClass,
  dndOverlayShellClass,
} from '@/components/dnd/dnd-surface';
import {
  REMOVE_ZONE_ID,
  SETLIST_DROPPABLE_ID,
  isLibraryDragData,
  isSetlistDragData,
  type DragItemData,
} from '@/components/dnd/types';
import { prefersReducedMotion } from '@/styles/tokens/motion';
import { cn } from '@/lib/utils';

export type CrossListInsertEvent = {
  songId: string;
  title: string;
  defaultKey: string | null;
  index: number;
};

export type CrossListDndProps = {
  /** 콘티 항목 id 순서 */
  itemIds: string[];
  disabled?: boolean;
  onReorder: (
    orderedIds: string[],
    context: { itemId: string; fromIndex: number; toIndex: number },
  ) => void | Promise<void>;
  onInsertFromLibrary: (event: CrossListInsertEvent) => void | Promise<void>;
  onRemoveByDrag: (itemId: string) => void | Promise<void>;
  /** DragOverlay에 그릴 내용 — 활성 항목 데이터 기준 */
  renderOverlay: (data: DragItemData) => ReactNode;
  children: ReactNode;
};

type InsertPreview = {
  /** 0..n — 이 인덱스 앞에 삽입 */
  index: number;
} | null;

type CrossListDndContextValue = {
  insertPreview: InsertPreview;
  activeData: DragItemData | null;
  isDraggingSetlist: boolean;
  isDraggingLibrary: boolean;
  /**
   * 드래그 중 미리보기 순번(1-based). null이면 확정 sortOrder를 쓴다.
   * 집어 든 동안 번호가 어긋나 보이지 않게 한다.
   */
  previewOrders: Map<string, number> | null;
};

const CrossListCtx = createContext<CrossListDndContextValue>({
  insertPreview: null,
  activeData: null,
  isDraggingSetlist: false,
  isDraggingLibrary: false,
  previewOrders: null,
});

export function useCrossListDnd() {
  return useContext(CrossListCtx);
}

/**
 * 충돌 우선순위: 제거 영역 > 포인터가 닿은 항목 > 최근접 중앙.
 * 라이브러리→콘티 교차와 콘티 내 정렬을 한 Context에서 처리한다.
 */
const collisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  if (pointerHits.some((hit) => hit.id === REMOVE_ZONE_ID)) {
    return pointerHits.filter((hit) => hit.id === REMOVE_ZONE_ID);
  }
  if (pointerHits.length > 0) return pointerHits;
  const rectHits = rectIntersection(args);
  if (rectHits.length > 0) return rectHits;
  return closestCenter(args);
};

function resolveInsertIndex(
  overId: UniqueIdentifier | null | undefined,
  itemIds: string[],
  activeId: UniqueIdentifier | null | undefined,
  pointerY: number | null,
  overTop: number | null,
  overHeight: number | null,
): number | null {
  if (overId == null) return null;
  const id = String(overId);
  if (id === REMOVE_ZONE_ID) return null;
  if (id === SETLIST_DROPPABLE_ID || id === 'dnd-setlist-empty') {
    return id === 'dnd-setlist-empty' ? 0 : itemIds.length;
  }

  const index = itemIds.indexOf(id);
  if (index < 0) return null;

  // 같은 항목 위면 아래쪽 절반이면 다음 칸
  let insert = index;
  if (pointerY != null && overTop != null && overHeight != null && overHeight > 0) {
    const mid = overTop + overHeight / 2;
    if (pointerY > mid) insert = index + 1;
  }

  // 콘티 항목을 자기 자리로 옮기는 중이면 보정
  if (activeId != null) {
    const from = itemIds.indexOf(String(activeId));
    if (from >= 0 && insert > from) insert -= 1;
  }
  return Math.max(0, Math.min(itemIds.length, insert));
}

/**
 * 공용 cross-container DnD 보드.
 * 화면별 스타일은 children / renderOverlay에만 둔다.
 */
export function CrossListDnd({
  itemIds,
  disabled,
  onReorder,
  onInsertFromLibrary,
  onRemoveByDrag,
  renderOverlay,
  children,
}: CrossListDndProps) {
  const sensors = useDndSensors();
  const [activeData, setActiveData] = useState<DragItemData | null>(null);
  const [insertPreview, setInsertPreview] = useState<InsertPreview>(null);
  /** 콘티 내 재정렬 시 over 인덱스 — 번호 미리보기용 */
  const [setlistOverIndex, setSetlistOverIndex] = useState<number | null>(null);
  const itemIdsRef = useRef(itemIds);
  itemIdsRef.current = itemIds;
  /** 드래그 시작 시점 순서 — 종료 안내가 낙관적 갱신과 레이스 나지 않게 */
  const dragStartIdsRef = useRef<string[]>(itemIds);
  const pointerYRef = useRef<number | null>(null);

  const resolveInsert = useCallback(
    (overId: UniqueIdentifier | null | undefined) => {
      return resolveInsertIndex(
        overId,
        itemIdsRef.current,
        activeData && isSetlistDragData(activeData) ? activeData.itemId : null,
        pointerYRef.current,
        null,
        null,
      );
    },
    [activeData],
  );

  const announcements = useMemo(
    () =>
      createKoreanDndAnnouncements({
        getSetlistIds: () => itemIdsRef.current,
        getDragStartIds: () => dragStartIdsRef.current,
        resolveInsertIndex: (overId) => resolveInsert(overId),
      }),
    [resolveInsert],
  );

  const previewOrders = useMemo(() => {
    if (activeData?.type === 'setlist') {
      const from = itemIds.indexOf(activeData.itemId);
      if (from < 0) return null;
      const to = setlistOverIndex ?? from;
      const preview = arrayMove(itemIds, from, to);
      const map = new Map<string, number>();
      // 목록에 남는 행은 연속 번호(1..n-1). 집어 든 곡 번호는 오버레이만.
      preview
        .filter((id) => id !== activeData.itemId)
        .forEach((id, index) => {
          map.set(id, index + 1);
        });
      map.set(activeData.itemId, to + 1);
      return map;
    }
    // 라이브러리 삽입은 지시선만 쓰고, 기존 번호는 확정값을 유지한다
    return null;
  }, [activeData, itemIds, setlistOverIndex]);

  const ctxValue = useMemo<CrossListDndContextValue>(
    () => ({
      insertPreview,
      activeData,
      isDraggingSetlist: activeData?.type === 'setlist',
      isDraggingLibrary: activeData?.type === 'library',
      previewOrders,
    }),
    [activeData, insertPreview, previewOrders],
  );

  function handleDragStart(event: DragStartEvent) {
    dragStartIdsRef.current = itemIdsRef.current.slice();
    const data = event.active.data.current;
    if (isSetlistDragData(data) || isLibraryDragData(data)) {
      setActiveData(data);
      if (isSetlistDragData(data)) {
        setSetlistOverIndex(itemIdsRef.current.indexOf(data.itemId));
      } else {
        setSetlistOverIndex(null);
      }
    } else {
      setActiveData(null);
      setSetlistOverIndex(null);
    }
    setInsertPreview(null);
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) {
      setInsertPreview(null);
      return;
    }
    if (String(over.id) === REMOVE_ZONE_ID) {
      setInsertPreview(null);
      return;
    }

    const overRect = over.rect;
    const translated = active.rect.current.translated;
    const pointerY = translated
      ? translated.top + translated.height / 2
      : pointerYRef.current;
    pointerYRef.current = pointerY;

    if (isSetlistDragData(active.data.current)) {
      const overIndex = itemIdsRef.current.indexOf(String(over.id));
      if (overIndex >= 0) setSetlistOverIndex(overIndex);
      setInsertPreview(null);
      return;
    }

    const index = resolveInsertIndex(
      over.id,
      itemIdsRef.current,
      null,
      pointerY,
      overRect.top,
      overRect.height,
    );
    if (index == null) {
      setInsertPreview(null);
      return;
    }

    if (isLibraryDragData(active.data.current)) {
      setInsertPreview({ index });
    } else {
      setInsertPreview(null);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const data = active.data.current;
    setActiveData(null);
    setInsertPreview(null);
    setSetlistOverIndex(null);

    if (!over || disabled) return;

    if (String(over.id) === REMOVE_ZONE_ID && isSetlistDragData(data)) {
      await onRemoveByDrag(data.itemId);
      return;
    }

    if (isLibraryDragData(data)) {
      const overRect = over.rect;
      const translated = active.rect.current.translated;
      const pointerY = translated
        ? translated.top + translated.height / 2
        : pointerYRef.current;
      const index =
        resolveInsertIndex(
          over.id,
          itemIdsRef.current,
          null,
          pointerY,
          overRect.top,
          overRect.height,
        ) ?? itemIdsRef.current.length;
      await onInsertFromLibrary({
        songId: data.songId,
        title: data.title,
        defaultKey: data.defaultKey,
        index,
      });
      return;
    }

    if (isSetlistDragData(data)) {
      const ids = itemIdsRef.current;
      const from = ids.indexOf(data.itemId);
      if (from < 0) return;

      let to: number;
      if (String(over.id) === SETLIST_DROPPABLE_ID) {
        to = ids.length - 1;
      } else {
        const overIndex = ids.indexOf(String(over.id));
        if (overIndex < 0) return;
        const overRect = over.rect;
        const translated = active.rect.current.translated;
        const pointerY = translated
          ? translated.top + translated.height / 2
          : pointerYRef.current;
        const mid = overRect.top + overRect.height / 2;
        to = pointerY != null && pointerY > mid ? overIndex : overIndex;
        // arrayMove는 from/to 인덱스를 그대로 받는다
        to = overIndex;
      }
      if (from === to) return;
      const next = arrayMove(ids, from, to);
      // 스크린리더 안내가 새 위치를 읽도록 ref를 먼저 갱신한다
      itemIdsRef.current = next;
      await onReorder(next, { itemId: data.itemId, fromIndex: from, toIndex: to });
    }
  }

  function handleDragCancel() {
    setActiveData(null);
    setInsertPreview(null);
    setSetlistOverIndex(null);
  }

  const reduce = prefersReducedMotion();

  return (
    <CrossListCtx.Provider value={ctxValue}>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        autoScroll={{ threshold: { x: 0.2, y: 0.2 } }}
        accessibility={{
          announcements,
          screenReaderInstructions: koreanScreenReaderInstructions,
        }}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={(e) => {
          void handleDragEnd(e);
        }}
        onDragCancel={handleDragCancel}
      >
        <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
          {children}
        </SortableContext>
        <DragOverlay dropAnimation={reduce ? null : undefined}>
          {activeData ? (
            <div
              className={cn(dndOverlayShellClass, !reduce && dndOverlayLiftClass)}
            >
              {renderOverlay(activeData)}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </CrossListCtx.Provider>
  );
}

export { SortableContext, SETLIST_DROPPABLE_ID };
