import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * SaveIndicator — 기준 문서: 현암교회-컴포넌트.md §1 · §10
 *
 * 저장 진행을 색만으로 전달하지 않는다. 오류는 아이콘+텍스트를 병기하고
 * solid `bg-destructive`는 쓰지 않는다(작은 글씨 대비 AA 미달).
 * saved → idle 전환 타이머는 호출측이 소유한다.
 */

export type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  | { kind: 'error'; message: string; onRetry?: () => void };

export type SaveIndicatorProps = {
  state: SaveState;
  variant?: 'inline' | 'compact';
  className?: string;
};

export function SaveIndicator({ state, variant = 'inline', className }: SaveIndicatorProps) {
  if (state.kind === 'idle') {
    return (
      <span
        data-slot="save-indicator"
        role="status"
        aria-live="polite"
        className={cn('inline-flex items-center text-sm text-muted-foreground', className)}
      >
        <span className="sr-only">저장 대기</span>
      </span>
    );
  }

  const compact = variant === 'compact';

  if (state.kind === 'saving') {
    return (
      <span
        data-slot="save-indicator"
        role="status"
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-1.5 text-sm text-muted-foreground',
          compact && 'gap-1 text-xs',
          className,
        )}
      >
        <Loader2 className={cn('animate-spin', compact ? 'size-3.5' : 'size-4')} aria-hidden />
        저장 중…
      </span>
    );
  }

  if (state.kind === 'saved') {
    return (
      <span
        data-slot="save-indicator"
        role="status"
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-1.5 text-sm text-muted-foreground',
          compact && 'gap-1 text-xs',
          className,
        )}
      >
        <Check className={cn(compact ? 'size-3.5' : 'size-4')} aria-hidden />
        저장됨
      </span>
    );
  }

  return (
    <span
      data-slot="save-indicator"
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-border bg-destructive-bg px-2 py-1 text-sm text-destructive-text',
        compact && 'gap-1 px-1.5 py-0.5 text-xs',
        className,
      )}
    >
      <AlertCircle className={cn(compact ? 'size-3.5' : 'size-4')} aria-hidden />
      <span className="min-w-0 truncate">{state.message || '저장하지 못했습니다'}</span>
      {state.onRetry ? (
        <button
          type="button"
          className="shrink-0 font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={state.onRetry}
        >
          다시 시도
        </button>
      ) : null}
    </span>
  );
}
