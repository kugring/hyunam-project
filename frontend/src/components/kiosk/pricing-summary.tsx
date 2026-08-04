import { cn } from '@/lib/utils';
import { formatWon } from '@/lib/format';
import { Separator } from '@/components/ui/separator';

/*
 * PricingSummary — 시안 ②④의 합계 표시
 *
 * 주간 무료·프로모션은 서버가 계산한 결과를 그대로 보여 준다.
 * 화면에서 금액을 다시 계산하지 않는다. 재계산하면 서버와 어긋난 금액이
 * 사용자에게 보이고, 현금 요청의 5분 가격 보장과도 충돌한다.
 */

export type PriceLine = {
  label: string;
  amount: number;
  /** 할인처럼 빼는 금액이면 true */
  negative?: boolean;
};

export function PricingSummary({
  lines,
  total,
  className,
}: {
  lines?: PriceLine[];
  total: number;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {lines?.map((line) => (
        <div key={line.label} className="flex items-center justify-between text-base">
          <span className="text-muted-foreground">{line.label}</span>
          <span className={line.negative ? 'text-success-text' : 'text-foreground'}>
            {line.negative ? '−' : ''}
            {formatWon(Math.abs(line.amount))}
          </span>
        </div>
      ))}

      {lines && lines.length > 0 && <Separator />}

      <div className="flex items-center justify-between">
        <span className="text-md font-semibold lg:text-lg">합계</span>
        <strong className="text-xl font-semibold lg:text-2xl">{formatWon(total)}</strong>
      </div>
    </div>
  );
}
