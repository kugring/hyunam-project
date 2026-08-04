import * as TabsPrimitive from '@radix-ui/react-tabs';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Tabs — 기준 문서: 현암교회-컴포넌트.md §1, 현암교회-화면조립계획.md §6
 * 키오스크 메뉴 카테고리와 옵션 그룹 전환에 쓴다.
 * 선택 상태를 색만으로 전달하지 않도록 `aria-selected`와 굵기를 함께 바꾼다.
 */

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn('inline-flex w-fit items-center gap-1 rounded-full bg-muted p-1', className)}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        'inline-flex h-11 items-center justify-center rounded-full px-4 text-base whitespace-nowrap transition-colors lg:h-14 lg:px-6 lg:text-md',
        'text-muted-foreground hover:text-foreground',
        'data-[state=active]:bg-card data-[state=active]:font-semibold data-[state=active]:text-foreground',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn('outline-none', className)} {...props} />;
}
