import { useState } from 'react';
import { Delete, RotateCcw } from 'lucide-react';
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
 *
 * 색: jraum 웜 시맨틱만. secondary(cobalt) 회청 키 금지.
 * 키 역할: del=한 글자 삭제, reset=전체 초기화.
 */

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'reset', '0', 'del'] as const;

export function PinKeypad({
  value,
  onChange,
  onReset,
  length = 4,
  error,
  locked = false,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  /** 전체 clear. 없으면 onChange('')로 연결. */
  onReset?: () => void;
  length?: number;
  /** 오류 문구. 있으면 점 영역이 흔들리고 alert로 읽힌다. */
  error?: string;
  /** 시도 초과 잠금 */
  locked?: boolean;
  className?: string;
}) {
  const [resetSpin, setResetSpin] = useState(false);

  const clearAll = () => {
    if (locked) return;
    onReset?.();
    onChange('');
    setResetSpin(true);
    window.setTimeout(() => setResetSpin(false), 320);
  };

  const press = (key: string) => {
    if (locked) return;
    if (key === 'del') onChange(value.slice(0, -1));
    else if (key === 'reset') clearAll();
    else if (value.length < length) onChange(value + key);
  };

  return (
    <div className={cn('flex w-full max-w-md flex-col items-center gap-7 font-kiosk lg:gap-8', className)}>
      <div
        className="flex w-full max-w-[20rem] items-center justify-between gap-3 rounded-2xl bg-muted/70 px-5 py-4 lg:max-w-none lg:gap-4 lg:px-6 lg:py-5"
        role="status"
        aria-label={`PIN ${length}자리 중 ${value.length}자리 입력됨`}
      >
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cn(
              'flex size-10 items-center justify-center rounded-xl border-2 transition-[background-color,border-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] lg:size-11',
              i < value.length
                ? 'scale-105 border-primary bg-primary/10'
                : 'border-border/80 bg-card/40',
              error && i < value.length && 'border-destructive-border bg-muted',
              error && i >= value.length && 'border-destructive-border/70',
            )}
          >
            <span
              className={cn(
                'size-3 rounded-full transition-[background-color,transform,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)] lg:size-3.5',
                i < value.length ? 'scale-100 bg-primary opacity-100' : 'scale-75 bg-transparent opacity-0',
                error && i < value.length && 'bg-destructive-text',
              )}
            />
          </span>
        ))}
      </div>

      {error && (
        <p role="alert" className="-mt-3 text-lg text-destructive-text">
          {error}
        </p>
      )}
      {locked && (
        <p role="alert" className="-mt-3 text-lg text-destructive-text">
          {/* 얼마나 기다려야 하는지 알려야 손님이 카운터로 갈지 판단할 수 있다 (J-08) */}
          PIN을 5번 틀려 5분 동안 잠겼습니다. 기다리거나 카페지기에게 말씀해 주세요.
        </p>
      )}

      <div className="grid w-full grid-cols-3 gap-3.5 lg:gap-4">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => press(key)}
            disabled={locked}
            aria-label={
              key === 'del' ? '한 자리 지우기' : key === 'reset' ? '처음부터 다시 입력' : `숫자 ${key}`
            }
            className={cn(
              'flex aspect-square items-center justify-center rounded-2xl bg-muted text-3xl text-foreground transition-[background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] lg:text-4xl',
              'hover:bg-primary/15 active:scale-[0.94] active:bg-primary/20 disabled:pointer-events-none disabled:opacity-40',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              (key === 'del' || key === 'reset') && 'text-second-foreground',
            )}
          >
            {key === 'del' ? (
              <Delete className="size-7 lg:size-8" />
            ) : key === 'reset' ? (
              <RotateCcw
                className={cn(
                  'size-7 transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out)] lg:size-8',
                  resetSpin && '-rotate-180',
                )}
              />
            ) : (
              key
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
