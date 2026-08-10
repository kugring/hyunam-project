import { useEffect, useRef, useState } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * QuantityStepper — Figma "수량 버튼"(169:188)
 *
 * 두 자리에서 쓰인다.
 *   compact : 장바구니 카드 안. 시안처럼 작은 알약이다.
 *   comfy   : 옵션 모달. 44px에서 시작해 넓은 화면에서 56px이 된다.
 *
 * compact는 시각 크기가 24px이라 그대로 두면 터치 목표 44px에 못 미친다 (§10).
 * Checkbox와 같은 방법으로 가상 요소를 써서 **보이는 크기는 유지한 채 히트
 * 영역만** 넓혔다. 레이아웃에 영향을 주지 않으면서 손가락으로 누를 수 있다.
 *
 * 수량 변화는 `aria-live`로 알린다. 숫자가 바뀐 걸 눈으로 못 봐도 읽힌다.
 */

const wrapper = cva('inline-flex items-center rounded-full border border-border bg-background', {
  variants: {
    size: {
      /* Figma 169:188 — px 9 / py 3 / gap 4 / inset shadow */
      compact: 'gap-1 px-[9px] py-[3px] shadow-[inset_0_2px_4px_1px_rgb(0_0_0/0.05)]',
      comfy: 'gap-1 p-1',
    },
  },
  defaultVariants: { size: 'comfy' },
});

const stepButton = cva(
  [
    'relative flex items-center justify-center rounded-full text-foreground',
    'transition-[background-color,transform,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
    'hover:bg-card active:scale-90 disabled:pointer-events-none disabled:opacity-40',
    /* 보이는 크기와 무관하게 최소 44px 히트 영역을 확보한다 */
    'after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[""]',
  ],
  {
    variants: {
      size: {
        compact: 'size-6',
        comfy: 'size-11 bg-card lg:size-14',
      },
    },
    defaultVariants: { size: 'comfy' },
  },
);

const readout = cva(
  'text-center text-foreground tabular-nums transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
  {
    variants: {
      size: {
        compact: 'min-w-8 text-md leading-[26px]',
        comfy: 'min-w-10 text-md lg:min-w-12 lg:text-lg',
      },
    },
    defaultVariants: { size: 'comfy' },
  },
);

export type QuantityStepperProps = {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  /** 접근성 라벨에 쓸 대상 이름. 예: "따뜻한 아메리카노" */
  label: string;
  className?: string;
} & VariantProps<typeof wrapper>;

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  label,
  size,
  className,
}: QuantityStepperProps) {
  const iconSize = size === 'compact' ? 'size-4' : 'size-5';
  const prev = useRef(value);
  const [tick, setTick] = useState(false);

  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    setTick(true);
    const t = window.setTimeout(() => setTick(false), 200);
    return () => window.clearTimeout(t);
  }, [value]);

  return (
    <div className={cn(wrapper({ size }), className)}>
      <button
        type="button"
        className={stepButton({ size })}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`${label} 수량 줄이기`}
      >
        <Minus className={iconSize} />
      </button>

      {/*
        aria-live와 aria-label을 같은 요소에 두면 안 된다 (J-03).
        label이 접근 가능한 이름을 덮어써 내용 변경 낭독이 "3"만 되거나,
        label 변경은 live 영역 낭독을 트리거하지 않아 아무 말도 안 하게 된다.
        보이는 숫자는 aria-hidden, 낭독은 sr-only 내용이 담당한다.
      */}
      <span className={cn(readout({ size }), tick && 'scale-110')}>
        <span aria-hidden="true">{value}</span>
        <span aria-live="polite" className="sr-only">{`${label} ${value}개`}</span>
      </span>

      <button
        type="button"
        className={stepButton({ size })}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`${label} 수량 늘리기`}
      >
        <Plus className={iconSize} />
      </button>
    </div>
  );
}
