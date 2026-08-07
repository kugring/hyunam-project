import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/** 5분 가격 보장 카운트다운. 만료 시각은 ISO 문자열. */
export function CashRequestCountdown({
  expiresAt,
  onExpire,
  className,
}: {
  expiresAt: string;
  onExpire?: () => void;
  className?: string;
}) {
  const [remainingMs, setRemainingMs] = useState(() => new Date(expiresAt).getTime() - Date.now());

  useEffect(() => {
    const tick = () => {
      const next = new Date(expiresAt).getTime() - Date.now();
      setRemainingMs(next);
      if (next <= 0) onExpire?.();
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, onExpire]);

  const clamped = Math.max(0, remainingMs);
  const minutes = Math.floor(clamped / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const expired = clamped <= 0;

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 rounded-[1.75rem] px-6 py-8 text-center',
        expired ? 'bg-destructive-bg text-destructive-text' : 'bg-secondary text-foreground',
        className,
      )}
      role="timer"
      aria-live="polite"
      aria-label={expired ? '가격 보장 만료' : `남은 시간 ${minutes}분 ${seconds}초`}
    >
      {expired ? (
        <p className="text-2xl font-semibold">가격 보장이 만료되었습니다</p>
      ) : (
        <>
          <p className="text-base text-muted-foreground">가격 보장 남은 시간</p>
          <p className="text-6xl font-semibold tracking-tight tabular-nums lg:text-7xl">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </p>
        </>
      )}
    </div>
  );
}
