import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/*
 * 5분 가격 보장 카운트다운. 만료 시각은 ISO 문자열.
 *
 * 접근성 (J-03)
 *   `role="timer"`의 암묵 `aria-live`는 `off`다. 여기에 `aria-live="polite"`를
 *   얹으면 1초마다 바뀌는 내용이 매번 낭독되어 5분 동안 300회가 된다.
 *   카페지기 목록에서는 대기 요청 수만큼 배수가 되어 화면을 못 쓰게 만든다.
 *
 *   그래서 자동 낭독은 끄고, 임계값에서만 별도 polite 영역으로 알린다.
 *   `announce`를 켠 쪽(키오스크 = 이 요청을 기다리는 당사자)만 듣는다.
 *   목록(카페지기)은 기본값 false라 조용하다.
 *
 *   `aria-label`은 타이머의 **용도**이고 남은 시간은 내용이 전달한다.
 *   매초 바뀌는 label은 포커스 시 재낭독을 유발한다.
 */

/** 알림을 띄울 남은 시간(초). 큰 값부터 내려오며 한 번씩만 지난다. */
const ANNOUNCE_AT = [60, 30] as const;

export function CashRequestCountdown({
  expiresAt,
  onExpire,
  announce = false,
  className,
}: {
  expiresAt: string;
  onExpire?: () => void;
  /** 임계값(1분·30초·만료)을 polite로 알린다. 목록에서는 끈다. */
  announce?: boolean;
  className?: string;
}) {
  const [remainingMs, setRemainingMs] = useState(() => new Date(expiresAt).getTime() - Date.now());
  const [notice, setNotice] = useState('');
  const expiredRef = useRef(false);
  const announcedRef = useRef<Set<number>>(new Set());
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    expiredRef.current = false;
    announcedRef.current = new Set();
    setNotice('');

    const tick = () => {
      const next = new Date(expiresAt).getTime() - Date.now();
      setRemainingMs(next);

      if (next <= 0) {
        // onExpire는 한 번만. 매 tick 호출하면 부모가 초당 리렌더된다.
        if (!expiredRef.current) {
          expiredRef.current = true;
          if (announce) setNotice('가격 보장이 만료되었습니다. 처음부터 다시 주문해 주세요.');
          onExpireRef.current?.();
        }
        return;
      }

      if (!announce) return;
      const seconds = Math.ceil(next / 1000);
      for (const mark of ANNOUNCE_AT) {
        if (seconds <= mark && !announcedRef.current.has(mark)) {
          announcedRef.current.add(mark);
          setNotice(
            mark >= 60 ? `가격 보장 ${mark / 60}분 남았습니다.` : `가격 보장 ${mark}초 남았습니다.`,
          );
          break;
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, announce]);

  const clamped = Math.max(0, remainingMs);
  const minutes = Math.floor(clamped / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const expired = clamped <= 0;

  return (
    <>
      <div
        className={cn(
          'flex flex-col items-center gap-2 rounded-[1.75rem] px-6 py-8 text-center',
          expired ? 'bg-destructive-bg text-destructive-text' : 'bg-secondary text-foreground',
          className,
        )}
        role="timer"
        aria-label="가격 보장 남은 시간"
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
      {announce && (
        <p aria-live="polite" className="sr-only">
          {notice}
        </p>
      )}
    </>
  );
}
