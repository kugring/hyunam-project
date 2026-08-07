import { songChipTone } from '@/features/worship/song-visual';
import { cn } from '@/lib/utils';

const CHIP_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-worship-chip-0-bg border-worship-chip-0-border text-worship-chip-0-text',
  1: 'bg-worship-chip-1-bg border-worship-chip-1-border text-worship-chip-1-text',
  2: 'bg-worship-chip-2-bg border-worship-chip-2-border text-worship-chip-2-text',
  3: 'bg-worship-chip-3-bg border-worship-chip-3-border text-worship-chip-3-text',
  4: 'bg-worship-chip-4-bg border-worship-chip-4-border text-worship-chip-4-text',
};

export function SongTagChip({
  tag,
  active,
  className,
}: {
  tag: string;
  active?: boolean;
  className?: string;
}) {
  const tone = songChipTone(tag);
  return (
    <span
      className={cn(
        'inline-flex max-w-[9rem] items-center truncate rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide',
        'shadow-[inset_0_1px_0_0_var(--worship-highlight-inset)]',
        active
          ? 'border-area-worship bg-secondary text-secondary-foreground ring-2 ring-area-worship/35'
          : CHIP_CLASS[tone],
        className,
      )}
    >
      {tag}
    </span>
  );
}
