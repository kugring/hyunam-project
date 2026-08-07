import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * FilterChip — 기준 문서: 현암교회-컴포넌트.md §1 · §10
 *
 * 적용된 목록 조건을 이름·값 쌍으로 보여주고 그 자리에서 제거한다.
 * Badge와 시각 계열은 같지만 Badge는 <span> 고정이라 제거 버튼을 담을 수 없다.
 * 그래서 별도 원자로 둔다. onRemove가 없으면 제거 버튼 없이 표시만 한다.
 */

export type FilterChipProps = {
  /** 조건 이름 (예: '검색') */
  label: string;
  /** 조건 값 (예: '은혜') */
  value: string;
  /** 지정하면 제거 버튼이 생긴다 */
  onRemove?: () => void;
  /** 제거 버튼 접근 이름. 기본 `${label} 조건 제거` */
  removeLabel?: string;
  className?: string;
};

export function FilterChip({ label, value, onRemove, removeLabel, className }: FilterChipProps) {
  return (
    <span
      data-slot="filter-chip"
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs whitespace-nowrap',
        className,
      )}
    >
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate font-medium text-foreground">{value}</span>
      {onRemove && (
        <button
          type="button"
          aria-label={removeLabel ?? `${label} 조건 제거`}
          className="flex size-4 items-center justify-center rounded-full text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={onRemove}
        >
          <X className="size-3.5" />
        </button>
      )}
    </span>
  );
}
