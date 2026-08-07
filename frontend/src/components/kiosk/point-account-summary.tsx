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
    <div className={cn('flex flex-col items-center gap-4 text-center', className)}>
      <p className="text-base text-muted-foreground">안녕하세요</p>
      <p className="text-3xl font-semibold tracking-tight lg:text-4xl">{name} 님</p>
      <WalletBalanceChip balance={balance} />
    </div>
  );
}
