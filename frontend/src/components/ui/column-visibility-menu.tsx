import { useId } from 'react';
import { Columns3 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/*
 * ColumnVisibilityMenu — 기준 문서: 현암교회-컴포넌트.md §1 · §10
 *
 * Popover + Checkbox 조합이다. DropdownMenu를 쓰지 않은 이유는 Radix 메뉴가
 * 항목을 고르면 닫히는 것이 기본이라 여러 열을 연속으로 토글하는 조작에 맞지
 * 않기 때문이다. 열 목록은 DataTable의 hiddenColumnKeys와 짝을 이룬다.
 *
 * locked 열은 감추는 대신 체크된 채 disabled로 보여준다. 목록에서 아예 빼면
 * 그 열이 존재한다는 사실 자체가 스크린리더에서 사라진다.
 */

export type ColumnVisibilityOption = {
  key: string;
  label: string;
  /** 끌 수 없는 열. 체크된 채 disabled로 보여준다 */
  locked?: boolean;
};

export type ColumnVisibilityMenuProps = {
  options: readonly ColumnVisibilityOption[];
  hiddenKeys: readonly string[];
  onChange: (hiddenKeys: string[]) => void;
  /** 트리거 버튼 접근 이름 */
  triggerLabel?: string;
  align?: 'start' | 'end';
  className?: string;
};

export function ColumnVisibilityMenu({
  options,
  hiddenKeys,
  onChange,
  triggerLabel = '표시할 열 선택',
  align = 'end',
  className,
}: ColumnVisibilityMenuProps) {
  const baseId = useId();

  function setVisible(key: string, visible: boolean) {
    const rest = hiddenKeys.filter((k) => k !== key);
    onChange(visible ? rest : [...rest, key]);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={triggerLabel}
          data-slot="column-visibility-trigger"
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-card-foreground',
            'transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            className,
          )}
        >
          <Columns3 className="size-5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-56 p-2">
        <div role="group" aria-label={triggerLabel} className="flex flex-col">
          {options.map((option) => {
            const id = `${baseId}-${option.key}`;
            const visible = option.locked || !hiddenKeys.includes(option.key);
            return (
              <div key={option.key} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted">
                <Checkbox
                  id={id}
                  checked={visible}
                  disabled={option.locked}
                  onCheckedChange={(checked) => setVisible(option.key, checked === true)}
                />
                <label
                  htmlFor={id}
                  className={cn(
                    'min-w-0 flex-1 truncate text-base',
                    option.locked ? 'text-muted-foreground' : 'text-foreground',
                  )}
                >
                  {option.label}
                </label>
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
