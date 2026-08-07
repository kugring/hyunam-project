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
    <section
      className={cn(
        'flex flex-col items-center gap-8 rounded-3xl bg-muted/40 p-8 shadow-xs lg:gap-10 lg:p-12',
        className,
      )}
    >
      <p className="text-md font-medium text-area-jraum lg:text-lg">현암교회 · 제이라움</p>
      <span
        className={cn(
          'flex size-20 items-center justify-center rounded-full lg:size-24',
          ok ? 'bg-success-bg text-success-text' : 'bg-destructive-bg text-destructive-text',
        )}
      >
        <Icon className="size-12 lg:size-14" aria-hidden="true" />
      </span>
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">
          {ok ? '제조를 기다리고 있어요' : '주문을 완료하지 못했습니다'}
        </h1>
        <span className="h-1.5 w-16 rounded-full bg-cta" aria-hidden />
        {ok && typeof queueAhead === 'number' && (
          <p className="text-2xl text-foreground lg:text-3xl">
            {queueAhead === 0 ? '바로 제조를 시작합니다' : `앞에 ${queueAhead}팀`}
          </p>
        )}
      </div>

      {ok && (
        <div className="flex w-full max-w-md flex-col gap-3 rounded-2xl bg-background/80 px-5 py-5 text-foreground">
          {lines.map((line) => (
            <div key={line.name} className="flex items-center justify-between text-lg">
              <span>{line.name}</span>
              <span className="text-muted-foreground">× {line.quantity}</span>
            </div>
          ))}
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold">총 결제 금액</span>
            <strong className="text-xl font-semibold text-area-jraum">{formatWon(total)}</strong>
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-3">
        <Button variant="cta" size="lg" onClick={onReturn}>
          처음으로 ({remaining})
        </Button>
        {!paused && (
          <Button variant="ghost" size="md" onClick={() => setPaused(true)}>
            잠시 더 보기
          </Button>
        )}
      </div>
    </section>
  );
}
