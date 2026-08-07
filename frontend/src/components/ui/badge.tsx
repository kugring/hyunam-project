import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Badge
 * 기준 문서: 현암교회-디자인토큰.md §2.5 · 현암교회-컴포넌트.md §1
 *
 * 배지는 본질적으로 작은 글씨라 solid 배경을 쓰지 않는다.
 * solid(`{status}-solid`) 위 라벨 대비는 3.0~3.7이고 이건 18px 이상 굵은 글꼴에서만
 * 성립한다. 배지는 그 크기가 될 수 없으므로 `{status}-bg` + `{status}-text` +
 * `{status}-border` 조합만 제공한다. solid variant는 의도적으로 없다.
 *
 * 상태는 색만으로 전달하지 않는다 (§8 체크리스트). 호출부에서 아이콘이나
 * 명시적 문구를 함께 넣는다.
 */

const badgeVariants = cva(
  [
    'inline-flex w-fit shrink-0 items-center justify-center gap-1',
    'rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap',
    "[&_svg:not([class*='size-'])]:size-3.5 [&_svg]:pointer-events-none",
  ],
  {
    variants: {
      variant: {
        neutral: 'border-border bg-muted text-muted-foreground',
        brand: 'border-transparent bg-secondary text-secondary-foreground',
        worship:
          'border-area-worship/50 bg-area-worship-chip text-area-worship-text shadow-key-glow',
        success: 'border-success-border bg-success-bg text-success-text',
        warning: 'border-warning-border bg-warning-bg text-warning-text',
        info: 'border-info-border bg-info-bg text-info-text',
        destructive: 'border-destructive-border bg-destructive-bg text-destructive-text',
      },
    },
    defaultVariants: { variant: 'neutral' },
  },
);

export type BadgeProps = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
