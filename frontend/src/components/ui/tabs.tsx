import * as TabsPrimitive from '@radix-ui/react-tabs';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Tabs — 기준 문서: 현암교회-컴포넌트.md §1, 현암교회-화면조립계획.md §6
 * 키오스크 메뉴 카테고리와 옵션 그룹 전환에 쓴다.
 * 선택 상태를 색만으로 전달하지 않도록 `aria-selected`와 굵기를 함께 바꾼다.
 *
 * size 기본 md는 키오스크 치수 클래스 문자열을 글자 그대로 유지한다.
 * sm은 좁은 인스펙터(약 384px)용이다.
 */

type TabsSize = 'md' | 'sm';

export const Tabs = TabsPrimitive.Root;

export function TabsList({
  className,
  size = 'md',
  ...props
}: ComponentProps<typeof TabsPrimitive.List> & { size?: TabsSize }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-size={size}
      className={cn(
        size === 'sm'
          ? 'inline-flex w-fit items-center gap-0.5 rounded-full bg-muted p-0.5'
          : 'inline-flex w-fit items-center gap-1 rounded-full bg-muted p-1',
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({
  className,
  size = 'md',
  ...props
}: ComponentProps<typeof TabsPrimitive.Trigger> & { size?: TabsSize }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      data-size={size}
      className={cn(
        size === 'sm'
          ? 'inline-flex h-8 items-center justify-center rounded-full px-3 text-sm whitespace-nowrap transition-colors'
          : 'inline-flex h-11 items-center justify-center rounded-full px-4 text-base whitespace-nowrap transition-colors lg:h-14 lg:px-6 lg:text-md',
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
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        'outline-none data-[state=active]:[animation:fade-in_var(--duration-fast)_var(--ease-out)_both]',
        className,
      )}
      {...props}
    />
  );
}
