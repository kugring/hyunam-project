import { cn } from '@/lib/utils';
import { formatSignedPoint } from '@/lib/format';

/*
 * LedgerAmount — 시안 ④의 포인트 내역 증감 표시
 *
 * 포인트는 불변 복식 원장이 단일 진실 원천이다. 이 컴포넌트는 읽기 전용이고
 * 금액을 직접 수정하는 경로를 제공하지 않는다 (현암교회-디자인UX검토.md §3).
 *
 * 색은 domain.css의 `--ledger-*`를 쓴다. 부호를 항상 문자로 함께 찍어
 * 색을 구분하지 못해도 방향을 알 수 있게 한다 (§10).
 */

export function LedgerAmount({ amount, className }: { amount: number; className?: string }) {
  const credit = amount > 0;
  return (
    <span
      data-slot="ledger-amount"
      className={cn('text-base font-semibold tabular-nums', credit ? 'text-ledger-credit' : 'text-ledger-debit', className)}
    >
      {formatSignedPoint(amount)}
    </span>
  );
}
