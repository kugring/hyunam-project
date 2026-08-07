import type { ReactNode } from 'react';
import { ShieldOff } from 'lucide-react';
import { cn } from '@/lib/utils';

type ForbiddenStateProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/**
 * ForbiddenState — 권한 없음·직책·위임 안내.
 * 오류(ErrorState)와 톤을 구분해 권한 문제로 읽히게 한다.
 */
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
        'flex flex-col items-start gap-4 border-l-4 border-warning-border bg-warning-bg px-5 py-6 font-sans sm:px-6',
        className,
      )}
      role="status"
    >
      <div
        className="flex size-10 items-center justify-center rounded-full bg-card text-warning-text"
        aria-hidden
      >
        <ShieldOff className="size-5" strokeWidth={1.5} />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
        {description ? <p className="max-w-prose text-base text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="pt-0.5">{action}</div> : null}
    </div>
  );
}
