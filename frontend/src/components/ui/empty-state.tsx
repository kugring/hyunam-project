import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/**
 * EmptyState — 검색 결과·목록이 비었을 때.
 * dashed 카드 벽을 쓰지 않고 좌측 액센트 + muted 면으로 상태를 알린다.
 */
export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        'flex flex-col items-start gap-4 border-l-4 border-border bg-muted/50 px-5 py-6 font-sans sm:px-6',
        className,
      )}
      role="status"
    >
      <div
        className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"
        aria-hidden
      >
        <Inbox className="size-5" strokeWidth={1.5} />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
        {description ? <p className="max-w-prose text-base text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="pt-0.5">{action}</div> : null}
    </div>
  );
}
