import { WalletBalanceChip } from '@/components/kiosk/wallet-balance-chip';
import { cn } from '@/lib/utils';

export function PointAccountSummary({
  name,
  balance,
  className,
}: {
  name: string;
  balance: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-card-foreground',
        className,
      )}
    >
      <p className="text-sm text-muted-foreground">포인트 계정</p>
      <p className="text-2xl font-semibold">{name}</p>
      <WalletBalanceChip balance={balance} />
    </div>
  );
}
