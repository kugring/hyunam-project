import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

type ErrorStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/**
 * ErrorState — 네트워크·서버·복원 충돌 등 복구 가능한 오류.
 * 색만으로 전달하지 않도록 아이콘·제목·재시도 슬롯을 함께 둔다.
 */
export function ErrorState({ title, description, action, className }: ErrorStateProps) {
  return (
    <div
      data-slot="error-state"
      className={cn(
        'flex flex-col items-start gap-4 border-l-4 border-destructive-border bg-destructive-bg px-5 py-6 font-sans sm:px-6',
        className,
      )}
      role="alert"
    >
      <div
        className="flex size-10 items-center justify-center rounded-full bg-card text-destructive-text"
        aria-hidden
      >
        <CircleAlert className="size-5" strokeWidth={1.5} />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold tracking-tight text-destructive-text">{title}</h2>
        {description ? (
          <p className="max-w-prose text-base text-destructive-text/90">{description}</p>
        ) : null}
      </div>
      {action ? <div className="pt-0.5">{action}</div> : null}
    </div>
  );
}
