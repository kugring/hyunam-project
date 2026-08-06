import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ErrorStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** ErrorState — 네트워크·서버·복원 충돌 등 복구 가능한 오류. */
export function ErrorState({ title, description, action, className }: ErrorStateProps) {
  return (
    <div
      data-slot="error-state"
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-border bg-destructive-bg p-6 font-sans',
        className,
      )}
      role="alert"
    >
      <h2 className="text-lg font-semibold text-destructive-text">{title}</h2>
      {description ? <p className="text-base text-destructive-text">{description}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
