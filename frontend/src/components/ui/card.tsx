import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Card
 * 기준 문서: 현암교회-컴포넌트.md §1
 *
 * Figma의 `Card` 세트와 같은 축을 쓴다 — Type(Static/Interactive) × State.
 * Interactive는 hover/active/focus를 가지므로 button이나 a로 렌더할 수 있게
 * `asChild` 대신 호출부에서 element를 넘기도록 열어 두었다.
 */

const cardVariants = cva(['rounded-lg border border-border bg-card text-card-foreground'], {
  variants: {
    type: {
      static: '',
      interactive: [
        'cursor-pointer transition-colors',
        'hover:bg-muted active:bg-secondary',
        'focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2',
      ],
    },
  },
  defaultVariants: { type: 'static' },
});

export type CardProps = ComponentProps<'div'> & VariantProps<typeof cardVariants>;

export function Card({ className, type, ...props }: CardProps) {
  return <div data-slot="card" className={cn(cardVariants({ type }), className)} {...props} />;
}

export function CardHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-header" className={cn('flex flex-col gap-1.5 p-4 lg:p-6', className)} {...props} />;
}

export function CardTitle({ className, ...props }: ComponentProps<'h3'>) {
  return <h3 data-slot="card-title" className={cn('text-lg font-semibold', className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="card-description" className={cn('text-sm text-muted-foreground', className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('p-4 pt-0 lg:p-6 lg:pt-0', className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-footer" className={cn('flex items-center gap-2 p-4 pt-0 lg:p-6 lg:pt-0', className)} {...props} />;
}

export { cardVariants };
