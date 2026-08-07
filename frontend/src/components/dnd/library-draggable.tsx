import type { CSSProperties, ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { DragHandle } from '@/components/dnd/drag-handle';
import { libraryDragId, type LibraryDragData } from '@/components/dnd/types';
import { prefersReducedMotion } from '@/styles/tokens/motion';
import { cn } from '@/lib/utils';

type LibraryDraggableProps = {
  songId: string;
  title: string;
  defaultKey?: string | null;
  disabled?: boolean;
  alreadyInSetlist?: boolean;
  className?: string;
  children: (ctx: { handle: ReactNode; isDragging: boolean }) => ReactNode;
};

/**
 * 곡 라이브러리 → 콘티로 끌어 넣는 소스 항목.
 */
export function LibraryDraggable({
  songId,
  title,
  defaultKey = null,
  disabled,
  alreadyInSetlist,
  className,
  children,
}: LibraryDraggableProps) {
  const data: LibraryDragData = {
    type: 'library',
    songId,
    title,
    defaultKey,
  };
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: libraryDragId(songId),
    data,
    disabled,
  });

  const reduce = prefersReducedMotion();
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition: reduce ? undefined : undefined,
  };

  const handle = (
    <DragHandle
      label={`「${title}」 곡을 콘티로 끌어 넣기`}
      listeners={listeners}
      attributes={attributes}
      disabled={disabled}
    />
  );

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'list-none',
        isDragging && 'opacity-40',
        alreadyInSetlist && 'opacity-80',
        className,
      )}
      data-dragging={isDragging || undefined}
    >
      {children({ handle, isDragging })}
    </li>
  );
}
