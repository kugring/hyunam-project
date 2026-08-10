import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Button
 * 기준 문서: 현암교회-디자인토큰.md §2.5, §3.2 · 현암교회-컴포넌트.md §10
 *
 * 크기 규칙 (§3.2)
 *   키오스크 전용 크기를 만들지 않고 반응형 축으로 처리한다.
 *   키오스크 프레임 1180×820은 항상 `lg:` 구간이므로 `lg` 크기가 그대로 56px가 된다.
 *
 * 대비 규칙 (§2.5)
 *   solid 배경 위 라벨은 대비가 3.0~3.7이라 대형 텍스트 기준으로만 성립한다.
 *   그래서 solid variant는 `sm`을 아예 받지 못하도록 타입에서 막았다.
 *   런타임 경고가 아니라 컴파일 오류여야 우회가 생기지 않는다.
 */

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap',
    'rounded-lg border-0 transition-[colors,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-5 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:opacity-90',
        cta: 'bg-cta text-cta-foreground hover:opacity-90',
        /** Worship 채널 주요 액션 — area-worship(cobalt). church CTA(rose/ember)와 분리 */
        worship: 'bg-area-worship text-primary-foreground hover:opacity-90',
        destructive: 'bg-destructive text-destructive-foreground hover:opacity-90',
        secondary: 'bg-secondary text-secondary-foreground hover:opacity-90',
        outline: 'border border-border bg-card text-card-foreground hover:bg-muted',
        ghost: 'text-foreground hover:bg-muted',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        // 36px — 관리자 화면의 보조 동작 전용. solid variant는 타입에서 막혀 있다.
        sm: 'h-9 px-3 text-sm',
        /*
         * 44px. 라벨을 16px가 아니라 18px로 둔 이유:
         * destructive·success·info의 solid 전경 대비가 3.0~3.7이라 대형 텍스트
         * 기준에서만 성립한다. md를 16px로 두면 `variant="destructive" size="md"`가
         * 규칙을 벗어나므로, 크기 스케일 자체를 하한에 맞춰 구조적으로 막는다.
         */
        md: 'h-11 px-4 text-md',
        // 44px -> 56px, 18px -> 20px. 키오스크 주요 버튼이 여기 해당한다.
        lg: 'h-11 px-5 text-md lg:h-14 lg:px-6 lg:text-lg',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

/** solid 배경이라 라벨 대비가 대형 텍스트 기준에서만 성립하는 variant */
type SolidVariant = 'primary' | 'cta' | 'worship' | 'destructive';
/** 배경 대비가 충분해 모든 크기를 쓸 수 있는 variant */
type SubtleVariant = 'secondary' | 'outline' | 'ghost' | 'link';

type Base = Omit<ComponentProps<'button'>, 'className'> & {
  className?: string;
  /** true면 자식 요소에 스타일만 입힌다 (Link 등을 버튼처럼 쓸 때) */
  asChild?: boolean;
};

export type ButtonProps = Base &
  (
    | { variant?: SolidVariant; size?: Exclude<VariantProps<typeof buttonVariants>['size'], 'sm'> }
    | { variant: SubtleVariant; size?: VariantProps<typeof buttonVariants>['size'] }
  );

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
