import { GripVertical } from 'lucide-react';
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core';
import { cn } from '@/lib/utils';

type DragHandleProps = {
  label: string;
  listeners?: DraggableSyntheticListeners;
  attributes?: DraggableAttributes;
  disabled?: boolean;
  className?: string;
};

/**
 * 명시적 드래그 핸들 — 행 전체 드래그로 텍스트 선택·클릭과 충돌하지 않게 한다.
 * native `<button>`은 Space가 click으로 처리되어 키보드 드래그와 충돌하므로
 * role="button" + tabIndex로 둔다. 보조 터치 목표 44px(`size-11`).
 */
export function DragHandle({
  label,
  listeners,
  attributes,
  disabled,
  className,
}: DragHandleProps) {
  return (
    <span
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn(
        'inline-flex size-11 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground',
        'transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'hover:bg-muted hover:text-foreground active:bg-muted/80',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'cursor-grab active:cursor-grabbing',
        disabled && 'pointer-events-none opacity-40',
        className,
      )}
      {...attributes}
      {...listeners}
    >
      <GripVertical className="size-5" aria-hidden />
    </span>
  );
}
