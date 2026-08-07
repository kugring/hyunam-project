import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

type MetricTileProps = {
  to: string;
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  emphasize?: boolean;
  className?: string;
};

/**
 * Worship 홈·조직 개요용 요약 타일.
 * 값은 fixture/실데이터에서 온 것만 넣는다(가짜 차트 금지).
 */
export function MetricTile({
  to,
  label,
  value,
  hint,
  icon,
  emphasize,
  className,
}: MetricTileProps) {
  return (
    <Link
      to={to}
      className={cn(
        'group relative flex min-h-28 flex-col justify-between overflow-hidden rounded-2xl p-4 transition-[transform,box-shadow,background-color] duration-[var(--duration-base)] ease-[var(--ease-out)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'active:scale-[0.99]',
        emphasize
          ? 'bg-area-worship text-primary-foreground shadow-panel'
          : 'bg-surface-raised shadow-raised ring-1 ring-border/70 hover:shadow-panel',
        className,
      )}
    >
      {!emphasize ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-area-worship via-area-worship/50 to-transparent"
        />
      ) : null}
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'text-sm font-medium',
            emphasize ? 'text-primary-foreground/85' : 'text-muted-foreground',
          )}
        >
          {label}
        </span>
        {icon ? (
          <span
            className={cn(
              '[&_svg]:size-4',
              emphasize ? 'text-primary-foreground/80' : 'text-area-worship-text',
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-0.5">
        <span
          className={cn(
            'text-2xl font-semibold tracking-tight tabular-nums',
            emphasize ? 'text-primary-foreground' : 'text-foreground',
          )}
        >
          {value}
        </span>
        {hint ? (
          <span
            className={cn(
              'text-xs tabular-nums',
              emphasize ? 'text-primary-foreground/75' : 'text-muted-foreground',
            )}
          >
            {hint}
          </span>
        ) : null}
      </div>
    </Link>
  );
}
