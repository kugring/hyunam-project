import { cn } from '@/lib/utils';

/*
 * PaymentMethodCard — 시작 화면 결제 방식 선택
 *
 * 레퍼런스: 흰 라운드 카드 + 두꺼운 주황 보더, 「결제 방식」+ 점선,
 * 현금|포인트 대형 CTA 2열. 계정 검색 UI 없음.
 */

export type PaymentMethod = 'point' | 'cash';

export function PaymentMethodCard({
  onSelect,
  className,
}: {
  onSelect: (method: PaymentMethod) => void;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'mx-auto w-full max-w-2xl rounded-[1.75rem] border-[6px] border-cta bg-card px-8 py-8 shadow-xs lg:max-w-3xl lg:px-12 lg:py-10',
        className,
      )}
      aria-label="결제 방식 선택"
    >
      <h1 className="text-center text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
        결제 방식
      </h1>
      <div
        className="mx-auto mt-5 max-w-md border-t-2 border-dashed border-foreground/35"
        aria-hidden
      />

      <div className="mt-8 grid grid-cols-2 gap-4 lg:gap-6" role="group">
        <button
          type="button"
          onClick={() => onSelect('cash')}
          className={cn(
            'flex min-h-20 items-center justify-center rounded-2xl bg-cta px-4 py-5 text-2xl font-semibold text-cta-foreground transition-[transform,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)] lg:min-h-24 lg:text-3xl',
            'hover:opacity-95 active:scale-[0.98]',
            'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
            'disabled:pointer-events-none disabled:opacity-40',
          )}
        >
          현금 결제
        </button>
        <button
          type="button"
          onClick={() => onSelect('point')}
          className={cn(
            'flex min-h-20 items-center justify-center rounded-2xl bg-cta px-4 py-5 text-2xl font-semibold text-cta-foreground transition-[transform,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)] lg:min-h-24 lg:text-3xl',
            'hover:opacity-95 active:scale-[0.98]',
            'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
            'disabled:pointer-events-none disabled:opacity-40',
          )}
        >
          포인트 결제
        </button>
      </div>
    </section>
  );
}
