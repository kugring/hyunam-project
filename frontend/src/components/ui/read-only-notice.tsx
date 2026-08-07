import { Eye } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * ReadOnlyNotice — 기준 문서: 현암교회-컴포넌트.md §1 · §10
 *
 * 읽기 전용은 경고도 오류도 아니므로 상태색을 쓰지 않는다.
 * strip=헤더 안 1줄 칩 · block=pane 상단 배너.
 */

export type ReadOnlyNoticeProps = {
  /** 왜 읽기 전용인지. 예: "소속되지 않은 팀입니다." */
  reason: string;
  /** 무엇을 할 수 없는지. 예: "편집은 조직 관리 권한이 필요합니다." */
  requirement?: string;
  variant?: 'strip' | 'block';
  className?: string;
};

export function ReadOnlyNotice({
  reason,
  requirement,
  variant = 'block',
  className,
}: ReadOnlyNoticeProps) {
  const strip = variant === 'strip';

  return (
    <div
      data-slot="read-only-notice"
      role="note"
      className={cn(
        'flex items-start gap-2 border border-border bg-muted text-foreground',
        strip
          ? 'inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs'
          : 'w-full rounded-md px-3 py-2.5 text-sm',
        className,
      )}
    >
      <Eye className={cn('shrink-0 text-muted-foreground', strip ? 'size-3.5' : 'size-4 mt-0.5')} aria-hidden />
      <div className={cn('min-w-0', strip ? 'truncate' : 'flex flex-col gap-0.5')}>
        <p className={cn(strip ? 'truncate' : 'font-medium')}>{reason}</p>
        {requirement && !strip ? (
          <p className="text-sm text-muted-foreground">{requirement}</p>
        ) : null}
        {requirement && strip ? (
          <span className="sr-only">{requirement}</span>
        ) : null}
      </div>
    </div>
  );
}
