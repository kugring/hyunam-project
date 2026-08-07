import { useDroppable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import { SETLIST_DROPPABLE_ID } from '@/components/dnd/types';
import { cn } from '@/lib/utils';

type SetlistDroppableProps = {
  children: ReactNode;
  className?: string;
  /** 라이브러리 드래그 중 드롭 가능 강조 */
  highlighted?: boolean;
};

/** 콘티 목록 드롭 컨테이너 — 빈 목록에도 떨어뜨릴 수 있게 한다. */
export function SetlistDroppable({
  children,
  className,
  highlighted,
}: SetlistDroppableProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: SETLIST_DROPPABLE_ID,
    data: { type: 'setlist-container' },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'min-h-0 flex-1 transition-[background-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        highlighted && 'bg-worship-item-hover-bg/60',
        isOver && highlighted && 'ring-2 ring-inset ring-area-worship/40',
        className,
      )}
    >
      {children}
    </div>
  );
}
