import { Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatPoint } from '@/lib/format';

/*
 * WalletBalanceChip — 시안 ②④의 보유 포인트 표시
 *
 * 포인트는 CafeAccount가 소유하고 불변 복식 원장이 단일 진실 원천이다.
 * 이 컴포넌트는 읽기 전용이며 잔액을 수정하는 경로를 제공하지 않는다.
 */

export function WalletBalanceChip({
  balance,
  insufficient = false,
  className,
}: {
  balance: number;
  /** 결제 금액보다 잔액이 적을 때. 색 외에 문구로도 알린다. */
  insufficient?: boolean;
  className?: string;
}) {
  return (
    <div
      data-slot="wallet-balance-chip"
      className={cn(
        'inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5',
        insufficient ? 'border-destructive-border bg-destructive-bg text-destructive-text' : 'border-border bg-muted text-foreground',
        className,
      )}
    >
      <Wallet className="size-5 shrink-0" aria-hidden="true" />
      <span className="text-sm text-muted-foreground">보유 포인트</span>
      <strong className="text-md font-semibold lg:text-lg">{formatPoint(balance)}</strong>
      {insufficient && <span className="text-sm">잔액 부족</span>}
    </div>
  );
}
