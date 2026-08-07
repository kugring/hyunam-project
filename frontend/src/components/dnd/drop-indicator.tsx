import { cn } from '@/lib/utils';

type DropIndicatorProps = {
  visible: boolean;
  className?: string;
};

/**
 * 삽입 지점 지시선 — 드래그 중 어디에 떨어질지 명확히 보여 준다.
 */
export function DropIndicator({ visible, className }: DropIndicatorProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none relative h-0 transition-opacity duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        visible ? 'opacity-100' : 'opacity-0',
        className,
      )}
    >
      <div className="absolute inset-x-3 -top-px h-0.5 rounded-full bg-area-worship" />
      <div className="absolute left-3 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-area-worship" />
    </div>
  );
}
