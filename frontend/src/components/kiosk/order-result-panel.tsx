import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { formatWon } from '@/lib/format';
import { Button } from '@/components/ui/button';

/*
 * OrderResultPanel — 시안 ④의 주문 완료 화면
 *
 * 흐름 규칙 (현암교회-디자인UX검토.md §1)
 *   완료 화면에는 "승인 대기"가 아니라 제조 대기와 앞선 팀 수를 표시한다.
 *   주문 거절·환불 취소 UI는 없다.
 *   자동 복귀 전 카운트다운과 계속하기 버튼을 제공한다 (§2).
 */

export type OrderResultLine = { name: string; quantity: number };

export function OrderResultPanel({
  status,
  orderNumber,
  lines,
  total,
  queueAhead,
  autoReturnSeconds = 5,
  onReturn,
  className,
}: {
  status: 'success' | 'failed';
  /** 주문 번호. 키오스크 완료 화면의 주인공 */
  orderNumber?: string;
  lines: OrderResultLine[];
  total: number;
  /** 앞서 제조를 기다리는 팀 수 */
  queueAhead?: number;
  autoReturnSeconds?: number;
  onReturn: () => void;
  className?: string;
}) {
  const [remaining, setRemaining] = useState(autoReturnSeconds);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (remaining <= 0) {
      onReturn();
      return;
    }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, paused, onReturn]);

  const ok = status === 'success';

  return (
    <section className={cn('flex w-full flex-col items-center gap-8 lg:gap-10', className)}>
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-lg font-medium text-area-jraum-text">JRAUM</p>
        <h1 className="text-3xl font-semibold tracking-tight lg:text-5xl">
          {ok ? '주문이 접수되었습니다' : '주문을 완료하지 못했습니다'}
        </h1>
      </div>

      {ok && orderNumber && (
        <div className="flex w-full max-w-md flex-col items-center gap-2 rounded-[1.75rem] bg-area-jraum px-6 py-8 text-primary-foreground">
          <p className="text-base text-primary-foreground/80">주문 번호</p>
          <p className="text-5xl font-semibold tracking-tight tabular-nums lg:text-6xl">{orderNumber}</p>
        </div>
      )}

      {ok && typeof queueAhead === 'number' && (
        <p className="text-2xl text-foreground lg:text-3xl">
          {queueAhead === 0 ? '바로 제조를 시작합니다' : `앞에 ${queueAhead}팀이 있어요`}
        </p>
      )}

      {ok && (
        <div className="flex w-full max-w-md flex-col gap-3">
          <ul className="divide-y divide-border border-y border-border">
            {lines.map((line) => (
              <li key={line.name} className="flex items-center justify-between py-3 text-lg">
                <span>{line.name}</span>
                <span className="text-muted-foreground">× {line.quantity}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between pt-1">
            <span className="text-lg font-semibold">결제 금액</span>
            <strong className="text-2xl font-semibold tabular-nums text-price">
              {formatWon(total)}
            </strong>
          </div>
        </div>
      )}

      <div className="flex w-full max-w-md flex-col items-stretch gap-3">
        <Button variant="cta" size="lg" onClick={onReturn}>
          처음으로 ({remaining})
        </Button>
        {!paused && (
          <Button variant="ghost" size="lg" onClick={() => setPaused(true)}>
            잠시 더 보기
          </Button>
        )}
      </div>
    </section>
  );
}
