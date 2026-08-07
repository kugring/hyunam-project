import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/*
 * TemperatureBadge — Figma 주문 화면 232:1433의 HOT / COLD 배지
 *
 * 주의: 온도는 메뉴의 필드가 아니라 OptionGroup "온도"의 CafeOption 값이다
 * (현암교회-데이터모델.md §5.3). 이 컴포넌트는 선택된 옵션 값을 표시할 뿐이다.
 *
 * 메뉴 사진 위에 얹히므로 solid 배경 + 흰 테두리로 사진과 분리한다.
 * 색은 domain.css의 `--temp-*`를 쓰며, 톤을 바꾸려면 그 파일만 고친다.
 *
 * 라벨은 영문 HOT/COLD를 쓴다. 시안이 그렇고, 사진 위 좁은 공간에서
 * 한글보다 짧아 잘리지 않는다. 스크린리더에는 한국어로 읽히도록 따로 붙인다.
 */

export type Temperature = 'hot' | 'cold';

const badge = cva(
  [
    'inline-flex w-fit shrink-0 items-center justify-center rounded-md border',
    'border-temp-badge-border px-2 py-0.5 whitespace-nowrap',
  ],
  {
    variants: {
      temperature: {
        hot: 'bg-temp-hot-bg text-cta-foreground', 
        cold: 'bg-temp-cold-bg text-cta-foreground',
      },
      size: {
        /* 장바구니 썸네일 위 — Figma 161:18433 ≈ 7.5px */
        sm: 'rounded-md border-[0.75px] px-[6.75px] py-[2.25px] text-[0.625rem] leading-3',
        /* 메뉴 카드 사진 위 */
        md: 'text-sm',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

const LABEL: Record<Temperature, { short: string; spoken: string }> = {
  hot: { short: 'HOT', spoken: '뜨거운 음료' },
  cold: { short: 'COLD', spoken: '차가운 음료' },
};

export function TemperatureBadge({
  temperature,
  size,
  className,
}: { temperature: Temperature; className?: string } & Pick<VariantProps<typeof badge>, 'size'>) {
  const { short, spoken } = LABEL[temperature];
  return (
    <span data-slot="temperature-badge" className={cn(badge({ temperature, size }), className)}>
      <span aria-hidden="true">{short}</span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
