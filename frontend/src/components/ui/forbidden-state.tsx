import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ForbiddenStateProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** ForbiddenState — 권한 없음·직책·위임 안내. */
export function ForbiddenState({
  title = '접근 권한이 없습니다',
  description = '필요 직책·팀·위임을 확인한 뒤 다시 시도해 주세요.',
  action,
  className,
}: ForbiddenStateProps) {
  return (
    <div
      data-slot="forbidden-state"
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-border bg-muted p-6 font-sans',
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
