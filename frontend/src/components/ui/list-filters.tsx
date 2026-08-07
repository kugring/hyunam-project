import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/*
 * ListFilters — 관리 목록 상단 필터 바.
 * Tabs·Select·Input·Button을 children으로 넣고, 좁은 화면에서는 세로로 쌓인다.
 * Popover/Calendar는 P5-04 범위 밖(DEFER).
 */

export type ListFiltersProps = ComponentProps<'div'> & {
  /** 스크린리더용 영역 이름 */
  label?: string;
  children: ReactNode;
  actions?: ReactNode;
};

export function ListFilters({
  className,
  label = '목록 필터',
  children,
  actions,
  ...props
}: ListFiltersProps) {
  return (
    <div
      data-slot="list-filters"
      role="search"
      aria-label={label}
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-border bg-card px-3 py-3 lg:flex-row lg:items-end lg:justify-between lg:gap-4 lg:px-4',
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ListFilterField({
  className,
  label,
  children,
  ...props
}: ComponentProps<'div'> & { label: string }) {
  return (
    <div
      data-slot="list-filter-field"
      className={cn('flex min-w-36 flex-1 flex-col gap-1.5 sm:max-w-xs', className)}
      {...props}
    >
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}
