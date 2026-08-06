import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** EmptyState — 검색 결과·목록이 비었을 때. */
export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-card p-6 font-sans',
        className,
      )}
      role="status"
    >
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {description ? <p className="text-base text-muted-foreground">{description}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
