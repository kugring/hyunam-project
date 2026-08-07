import type { CSSProperties, ReactNode } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DragHandle } from '@/components/dnd/drag-handle';
import type { SetlistDragData } from '@/components/dnd/types';
import { prefersReducedMotion } from '@/styles/tokens/motion';
import { cn } from '@/lib/utils';

type SortableItemProps = {
  id: string;
  title: string;
  disabled?: boolean;
  flash?: boolean;
  className?: string;
  /** 좁은 콘티 패널 등에서 핸들 터치 목표를 줄일 때 */
  handleClassName?: string;
  children: (ctx: {
    handle: ReactNode;
    isDragging: boolean;
    isOver: boolean;
  }) => ReactNode;
};

/**
 * 범용 정렬 가능 행 셸 — 화면 스타일은 children으로 얹는다.
 */
export function SortableItem({
  id,
  title,
  disabled,
  flash,
  className,
  handleClassName,
  children,
}: SortableItemProps) {
  const data: SetlistDragData = { type: 'setlist', itemId: id, title };
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({ id, data, disabled });

  const reduce = prefersReducedMotion();
  const style: CSSProperties = {
    transform: CSS.Transform.toString(
      transform
        ? {
            ...transform,
            scaleX: 1,
            scaleY: 1,
          }
        : null,
    ),
    transition: reduce ? undefined : transition,
  };

  const handle = (
    <DragHandle
      label={`「${title}」 순서 변경 핸들`}
      listeners={listeners}
      attributes={attributes}
      disabled={disabled}
      className={handleClassName}
    />
  );

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'relative list-none',
        /* 고스트는 자리만 남기고 숨긴다 — 번호·내용이 어긋나 보이지 않게 */
        isDragging && 'z-10 opacity-0',
        flash &&
          '[animation:row-flash_var(--duration-slow)_var(--ease-out)_both] motion-reduce:animate-none',
        className,
      )}
      data-dragging={isDragging || undefined}
    >
      {children({ handle, isDragging, isOver })}
    </li>
  );
}
