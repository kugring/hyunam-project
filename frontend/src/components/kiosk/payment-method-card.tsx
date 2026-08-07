import { Banknote, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * PaymentMethodCard — 결제 방식 선택
 *
 * 흐름 규칙 (현암교회-컴포넌트.md §2, 화면조립계획.md §5)
 *   대기 화면 다음에 결제수단을 **먼저** 고른다. 주문자 유형 선택이나
 *   CafeAccount 검색 화면은 만들지 않는다.
 *   포인트 -> PIN 단독 로그인, 현금 -> 계정 없이 바로 메뉴.
 */

export type PaymentMethod = 'point' | 'cash';

const METHODS: {
  value: PaymentMethod;
  label: string;
  hint: string;
  Icon: typeof Wallet;
  accent: 'primary' | 'cta';
}[] = [
  {
    value: 'point',
    label: '포인트 결제',
    hint: 'PIN으로 로그인하고 포인트 사용',
    Icon: Wallet,
    accent: 'primary',
  },
  {
    value: 'cash',
    label: '현금 결제',
    hint: '주문 후 카운터에서 현금 결제',
    Icon: Banknote,
    accent: 'cta',
  },
];

export function PaymentMethodCard({
  onSelect,
  className,
}: {
  onSelect: (method: PaymentMethod) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-5 lg:flex-row lg:gap-7', className)} role="group" aria-label="결제 방식 선택">
      {METHODS.map(({ value, label, hint, Icon, accent }) => (
        <button
          key={value}
          type="button"
          onClick={() => onSelect(value)}
          className={cn(
            'flex min-h-16 flex-1 flex-col items-center justify-center gap-4 rounded-3xl bg-muted/60 p-8 text-foreground shadow-xs transition-[background-color,transform,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-out)] lg:min-h-72 lg:gap-5 lg:p-12',
            accent === 'primary'
              ? 'ring-2 ring-area-jraum/25 hover:bg-muted hover:ring-area-jraum/55'
              : 'ring-2 ring-cta/25 hover:bg-muted hover:ring-cta/55',
            'active:scale-[0.99] active:bg-secondary',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          )}
        >
          <span
            className={cn(
              'flex size-16 items-center justify-center rounded-2xl lg:size-20',
              accent === 'primary' ? 'bg-area-jraum/12 text-area-jraum' : 'bg-cta/12 text-cta',
            )}
          >
            <Icon className="size-9 lg:size-11" aria-hidden="true" />
          </span>
          <span className="text-xl font-semibold lg:text-3xl">{label}</span>
          <span className="max-w-xs text-center text-base text-muted-foreground lg:text-lg">{hint}</span>
        </button>
      ))}
    </div>
  );
}
