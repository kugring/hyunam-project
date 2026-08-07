import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Input
 * 기준 문서: 현암교회-디자인토큰.md §3.2 · 현암교회-디자인UX검토.md §2
 *
 * 오류를 색만으로 전달하지 않는다. `invalid`는 테두리와 함께 `aria-invalid`를
 * 세우고, 호출부는 오류 문구를 `aria-describedby`로 연결한다.
 * 높이는 버튼과 같은 반응형 축(44px -> 56px)을 쓴다.
 */

export type InputProps = ComponentProps<'input'> & {
  /** 오류 상태. 테두리와 aria-invalid를 함께 바꾼다. */
  invalid?: boolean;
};

export function Input({ className, type = 'text', invalid, ...props }: InputProps) {
  return (
    <input
      type={type}
      data-slot="input"
      aria-invalid={invalid || undefined}
      className={cn(
        'flex h-11 w-full rounded-md border bg-card px-3 text-base text-card-foreground lg:h-14 lg:px-4',
        'placeholder:text-muted-foreground',
        'transition-[border-color,background-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:cursor-not-allowed disabled:opacity-50',
        invalid ? 'border-destructive-border' : 'border-input',
        className,
      )}
      {...props}
    />
  );
}
