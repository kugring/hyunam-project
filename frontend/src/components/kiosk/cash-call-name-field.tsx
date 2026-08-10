import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function CashCallNameField({
  value,
  onChange,
  error,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor="cash-call-name">호출명</Label>
      <Input
        id="cash-call-name"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="예: 홍길동"
        invalid={!!error}
        aria-describedby={error ? 'cash-call-name-error' : undefined}
        autoComplete="off"
      />
      {error && (
        <p id="cash-call-name-error" role="alert" className="text-sm text-destructive-text">
          {error}
        </p>
      )}
      <p className="text-sm text-muted-foreground">카페지기가 부를 이름입니다. 계정 없이 주문합니다.</p>
    </div>
  );
}
