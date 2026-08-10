import { useEffect, useState } from 'react';
import { Ban, Check, Clock, TimerOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/*
 * 현금 요청·포인트 충전 요청의 상태와 남은 시간 (J-07e)
 *
 * `order-status.tsx`와 같은 자리를 차지한다 — 상태 표현을 데이터로 고정해
 * 화면마다 다시 쓰지 않게 한다. 주문은 그 파일, 만료가 있는 요청은 이 파일이다.
 *
 * **왜 새로 만들었나.** 두 화면이 상태를 `<Badge>{r.status}</Badge>`로 그려서
 * 카페지기에게 `WAITING`·`CONFIRMED`가 그대로 보였다. 색 하나 + 영문 enum은
 * D5가 요구하는 "신호 둘 이상"도 아니고, 저 화면을 쓰는 사람은 개발자가 아니다.
 *
 * 카운트다운은 `CashRequestCountdown`(키오스크 히어로, `text-6xl`)과 다르다.
 * 저건 손님이 한 건을 기다리며 보는 패널이고, 여기는 카페지기가 여러 건을
 * 훑는 목록이다. 같은 숫자라도 밀도가 다르다.
 */

/** 이 시간 이하로 남으면 임박. 홈 큐와 목록이 같은 값을 봐야 한 요청이 두 화면에서 같아 보인다. */
export const URGENT_MS = 90_000;

/**
 * 현금(`CONFIRMED`)과 충전(`COMPLETED`)은 성공 이름이 다르다. 한 표에 둘 다 담아
 * 화면이 자기 enum만 넘기면 되게 한다.
 */
type RequestStatus = 'WAITING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';

const STATUS_META: Record<
  RequestStatus,
  { label: string; variant: 'warning' | 'success' | 'neutral' | 'destructive'; Icon: typeof Clock }
> = {
  WAITING: { label: '기다리는 중', variant: 'warning', Icon: Clock },
  CONFIRMED: { label: '수납 확인', variant: 'success', Icon: Check },
  COMPLETED: { label: '충전 완료', variant: 'success', Icon: Check },
  CANCELLED: { label: '취소됨', variant: 'neutral', Icon: Ban },
  EXPIRED: { label: '시간 지남', variant: 'destructive', Icon: TimerOff },
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const { label, variant, Icon } = STATUS_META[status];
  return (
    <Badge variant={variant}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}

/** 1초마다 현재 시각. 카운트다운을 그리는 쪽이 각자 setInterval을 두지 않게 한다. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function remainingLabel(ms: number): string {
  if (ms <= 0) return '만료됨';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${String(s).padStart(2, '0')} 남음`;
}

/**
 * 목록용 남은 시간 한 줄.
 *
 * `role="timer"`에 `aria-live`를 얹지 않는다 — 목록에 요청이 n건이면 매초 n번
 * 낭독된다(연출지시서 공통 계약). 낭독이 필요한 쪽은 키오스크고 그건
 * `CashRequestCountdown`의 `announce`가 맡는다.
 */
export function RequestCountdown({
  expiresAt,
  className,
}: {
  expiresAt: string;
  className?: string;
}) {
  const now = useNow();
  const left = new Date(expiresAt).getTime() - now;
  const urgent = left <= URGENT_MS;
  const expired = left <= 0;

  return (
    <p
      role="timer"
      aria-label="가격 보장 남은 시간"
      className={cn(
        'flex items-center gap-1.5 text-sm font-semibold tabular-nums',
        expired ? 'text-muted-foreground' : urgent ? 'text-destructive-text' : 'text-foreground',
        className,
      )}
    >
      <Clock className="size-4 shrink-0" aria-hidden="true" />
      {remainingLabel(left)}
      {urgent && !expired && <span className="font-medium">· 서둘러 주세요</span>}
    </p>
  );
}
