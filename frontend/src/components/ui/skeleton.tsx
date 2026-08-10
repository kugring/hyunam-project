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
      aria-hidden
      className={cn('animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)}
      {...props}
    />
  );
}

type SkeletonStackProps = {
  /** 목록 행 수. 기본 3 — PostListItem 밀도에 맞춤 */
  rows?: number;
  className?: string;
};

/**
 * SkeletonStack — L-IndexList 밀도의 기본 로딩 골격.
 * PageStatus loading 기본값으로 써서 콘텐츠 전환 시 레이아웃 시프트를 줄인다.
 */
export function SkeletonStack({ rows = 3, className }: SkeletonStackProps) {
  return (
    <div
      data-slot="skeleton-stack"
      className={cn('flex flex-col', className)}
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-2 border-b border-border py-6 first:border-t"
          aria-hidden
        >
          <Skeleton className="h-7 w-[min(100%,16rem)]" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-4 w-1/3 max-w-48" />
        </div>
      ))}
    </div>
  );
}
