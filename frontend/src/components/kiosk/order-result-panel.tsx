import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatWon } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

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
  lines,
  total,
  queueAhead,
  autoReturnSeconds = 5,
  onReturn,
  className,
}: {
  status: 'success' | 'failed';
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
  const Icon = ok ? CheckCircle2 : XCircle;

  return (
    <section className={cn('flex flex-col items-center gap-6 p-6 lg:p-10', className)}>
      <Icon
        className={cn('size-16 lg:size-20', ok ? 'text-success-text' : 'text-destructive-text')}
        aria-hidden="true"
      />
      <h1 className="text-xl font-semibold lg:text-2xl">
        {ok ? '주문이 완료되었습니다' : '주문을 완료하지 못했습니다'}
      </h1>

      {ok && typeof queueAhead === 'number' && (
        <p className="text-md text-second-foreground lg:text-lg">
          {queueAhead === 0 ? '바로 제조를 시작합니다' : `앞에 ${queueAhead}팀이 기다리고 있습니다`}
        </p>
      )}

      {ok && (
        <div className="flex w-full max-w-md flex-col gap-2 rounded-lg border border-border bg-card p-4 text-card-foreground">
          {lines.map((line) => (
            <div key={line.name} className="flex items-center justify-between text-base">
              <span>{line.name}</span>
              <span className="text-muted-foreground">x {line.quantity}</span>
            </div>
          ))}
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-md font-semibold">총 결제 금액</span>
            <strong className="text-lg font-semibold">{formatWon(total)}</strong>
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-2">
        <Button size="lg" onClick={onReturn}>
          처음으로 돌아가기 ({remaining})
        </Button>
        {!paused && (
          <Button variant="ghost" size="sm" onClick={() => setPaused(true)}>
            잠시 더 보기
          </Button>
        )}
      </div>
    </section>
  );
}
