import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * Skeleton — 목록·상세·견적 로딩 플레이스홀더.
 * 기준: 현암교회-컴포넌트.md §1
 */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn('animate-pulse rounded-md bg-muted', className)}
      {...props}
    />
  );
}
