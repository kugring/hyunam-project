import { Delete } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * PinKeypad — 시안 흐름의 포인트 결제 PIN 입력
 *
 * 인증 규칙 (CLAUDE.md · 화면조립계획.md §5)
 *   포인트는 PIN 단독으로 CafeAccount를 찾는다. 아이디나 계정 검색 단계가 없다.
 *
 * 접근성 (§2 체크리스트)
 *   오류는 색만으로 전달하지 않는다. 문구와 `role="alert"`를 함께 쓴다.
 *   입력 자릿수는 점으로 보여 주되 `aria-label`로도 읽히게 한다.
 */

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export function PinKeypad({
  value,
  onChange,
  length = 4,
  error,
  locked = false,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  length?: number;
  /** 오류 문구. 있으면 점 영역이 흔들리고 alert로 읽힌다. */
  error?: string;
  /** 시도 초과 잠금 */
  locked?: boolean;
  className?: string;
}) {
  const press = (key: string) => {
    if (locked) return;
    if (key === 'del') onChange(value.slice(0, -1));
    else if (value.length < length) onChange(value + key);
  };

  return (
    <div className={cn('flex flex-col items-center gap-7', className)}>
      <div
        className="flex gap-3.5"
        role="status"
        aria-label={`PIN ${length}자리 중 ${value.length}자리 입력됨`}
      >
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-4 rounded-full border-2 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
              i < value.length ? 'border-area-jraum bg-area-jraum' : 'border-border bg-muted/40',
              error && 'border-destructive-border bg-transparent',
            )}
          />
        ))}
      </div>

      {error && (
        <p role="alert" className="text-lg text-destructive-text">
          {error}
        </p>
      )}
      {locked && (
        <p role="alert" className="text-lg text-destructive-text">
          입력 시도가 많아 잠겼습니다. 카페지기에게 문의해 주세요.
        </p>
      )}

      <div className="grid grid-cols-3 gap-3.5 lg:gap-4">
        {KEYS.map((key, i) =>
          key === '' ? (
            <span key={`gap-${i}`} />
          ) : (
            <button
              key={key}
              type="button"
              onClick={() => press(key)}
              disabled={locked}
              aria-label={key === 'del' ? '한 자리 지우기' : `숫자 ${key}`}
              className={cn(
                'flex size-16 min-h-14 min-w-14 items-center justify-center rounded-2xl bg-muted/70 text-2xl text-foreground shadow-xs transition-[background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] lg:size-20 lg:text-3xl',
                'hover:bg-muted active:scale-[0.97] active:bg-secondary disabled:pointer-events-none disabled:opacity-40',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              )}
            >
              {key === 'del' ? <Delete className="size-6" /> : key}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
