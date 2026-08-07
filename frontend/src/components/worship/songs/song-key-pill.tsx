import { cn } from '@/lib/utils';

/** 조성 키 — 빛나는 배지 (토큰: worship-key-* · shadow-worship-key-glow) */
export function SongKeyPill({
  value,
  className,
  size = 'md',
}: {
  value: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-md border border-worship-key-border',
        'bg-worship-key-bg font-mono font-semibold tracking-wide text-worship-key-text',
        'shadow-worship-key-glow',
        size === 'sm'
          ? 'min-w-[2.25rem] px-1.5 py-0.5 text-xs'
          : 'min-w-[2.5rem] px-2 py-0.5 text-sm',
        className,
      )}
    >
      <span className="sr-only">조성 </span>
      {value}
    </span>
  );
}
