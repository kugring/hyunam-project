import { Banknote, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * PaymentMethodCard — 시안 ①의 결제 방식 선택
 *
 * 흐름 규칙 (현암교회-컴포넌트.md §2, 화면조립계획.md §5)
 *   대기 화면 다음에 결제수단을 **먼저** 고른다. 주문자 유형 선택이나
 *   CafeAccount 검색 화면은 만들지 않는다.
 *   포인트 -> PIN 단독 로그인, 현금 -> 계정 없이 바로 메뉴.
 */

export type PaymentMethod = 'point' | 'cash';

const METHODS: { value: PaymentMethod; label: string; hint: string; Icon: typeof Wallet }[] = [
  { value: 'point', label: '포인트 결제', hint: 'PIN 번호로 계정을 확인합니다', Icon: Wallet },
  { value: 'cash', label: '현금 결제', hint: '주문 후 카페지기에게 결제합니다', Icon: Banknote },
];

export function PaymentMethodCard({
  onSelect,
  className,
}: {
  onSelect: (method: PaymentMethod) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-4 lg:flex-row', className)} role="group" aria-label="결제 방식 선택">
      {METHODS.map(({ value, label, hint, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => onSelect(value)}
          className={cn(
            'flex min-h-11 flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-6 text-card-foreground transition-colors lg:min-h-56 lg:gap-3 lg:p-10',
            'hover:bg-muted active:bg-secondary',
          )}
        >
          <Icon className="size-8 lg:size-12" aria-hidden="true" />
          <span className="text-lg font-semibold lg:text-2xl">{label}</span>
          <span className="text-sm text-muted-foreground lg:text-base">{hint}</span>
        </button>
      ))}
    </div>
  );
}
