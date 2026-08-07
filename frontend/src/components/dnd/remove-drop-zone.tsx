import { useDroppable } from '@dnd-kit/core';
import { Trash2 } from 'lucide-react';
import { dndRemoveOverlayClass } from '@/components/dnd/dnd-surface';
import { REMOVE_ZONE_ID } from '@/components/dnd/types';
import { cn } from '@/lib/utils';

type RemoveDropZoneProps = {
  active: boolean;
  className?: string;
};

/**
 * 명시적 제거 드롭 영역 — 레이아웃 흐름 밖 오버레이.
 * 나타날 때 목록 항목 좌표를 밀지 않는다.
 */
export function RemoveDropZone({ active, className }: RemoveDropZoneProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: REMOVE_ZONE_ID,
    data: { type: 'remove' },
    disabled: !active,
  });

  return (
    <div
      ref={setNodeRef}
      role="region"
      aria-label="콘티에서 빼기 영역"
      aria-hidden={!active}
      className={cn(
        dndRemoveOverlayClass,
        'flex min-h-14 items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm font-medium',
        'transition-[opacity,transform,background-color,border-color] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        active
          ? 'pointer-events-auto opacity-100'
          : 'pointer-events-none opacity-0',
        isOver
          ? 'border-destructive bg-destructive-bg text-destructive-text scale-[1.01]'
          : 'border-border text-muted-foreground',
        className,
      )}
    >
      <Trash2 className="size-4 shrink-0" aria-hidden />
      {isOver ? '여기에 놓으면 목록에서 빠집니다' : '여기로 끌어다 놓아 빼기'}
    </div>
  );
}
