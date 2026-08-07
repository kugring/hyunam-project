import type { PracticeVersionFixture } from '@/features/worship/practice-fixtures';
import { practiceVersionSourceLabel } from '@/features/worship/practice-labels';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type ScoreMetaBarProps = {
  version: PracticeVersionFixture;
  className?: string;
  compact?: boolean;
};

/** PracticeItemVersion 필드만 표시 — enum은 한국어 라벨 */
export function ScoreMetaBar({ version, className, compact }: ScoreMetaBarProps) {
  const chips: { label: string; value: string }[] = [];
  if (version.performance_key) chips.push({ label: '키', value: version.performance_key });
  if (version.tempo_note) chips.push({ label: '템포', value: version.tempo_note });
  if (version.repeat_note) chips.push({ label: '반복', value: version.repeat_note });

  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 rounded-xl bg-worship-panel px-3 py-2 ring-1 ring-worship-item-border sm:flex-row sm:items-center sm:justify-between',
        compact && 'py-1.5',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h2
            className={cn(
              'truncate font-semibold tracking-tight text-foreground',
              compact ? 'text-base' : 'text-lg',
            )}
          >
            {version.title_snapshot}
          </h2>
          {version.artist_snapshot ? (
            <span className="truncate text-sm text-muted-foreground">{version.artist_snapshot}</span>
          ) : null}
        </div>
        {!compact && version.item_note ? (
          <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{version.item_note}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="neutral" className="tabular-nums">
          버전 {version.version_number}
        </Badge>
        <Badge variant="worship">{practiceVersionSourceLabel(version.version_source)}</Badge>
        {chips.map((chip) => (
          <span
            key={chip.label}
            className="inline-flex items-center gap-1 rounded-md bg-worship-item-bg px-2.5 py-1 text-sm text-area-worship-text ring-1 ring-worship-item-border"
          >
            <span className="text-xs text-muted-foreground">{chip.label}</span>
            <span className="font-medium tabular-nums">{chip.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
