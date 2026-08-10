import { Search } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type SearchInputProps = Omit<ComponentProps<typeof Input>, 'type'> & {
  /** 래퍼(relative)에 붙는 클래스 */
  containerClassName?: string;
};

/**
 * 아이콘+입력 공용 필드.
 * Input 기본 `lg:px-4`가 `pl-*`를 덮어 아이콘과 플레이스홀더가 겹치던 문제를
 * `lg:pl-*`·고정 높이로 차단한다.
 */
export function SearchInput({ className, containerClassName, ...props }: SearchInputProps) {
  return (
    <div className={cn('relative w-full', containerClassName)}>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        className={cn(
          // Input 기본 h·pl/pr를 덮는다. pl-11(44px)로 아이콘(≈28px)과 문구 간격을 확보.
          'h-9 py-0 pl-11 pr-3 text-sm lg:h-9 lg:pl-11 lg:pr-3 lg:text-sm',
          '[-webkit-appearance:none] [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden',
          className,
        )}
        {...props}
      />
    </div>
  );
}
