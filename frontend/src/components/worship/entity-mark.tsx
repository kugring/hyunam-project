import { markToneClass } from '@/features/worship/mark-tone';
import { cn } from '@/lib/utils';

type EntityMarkProps = {
  label: string;
  className?: string;
  /** soft=틴트 면, solid·gradient=그라디언트 덩어리(기본) */
  tone?: 'soft' | 'solid' | 'gradient';
};

/** 날짜형 제목(8월 …)에서 숫자·월/일만 남지 않도록 의미 있는 글자를 고른다. */
function markLetter(label: string): string {
  const trimmed = label.trim();
  const preferred = [...trimmed].find(
    (ch) => /[A-Za-z가-힣]/.test(ch) && ch !== '월' && ch !== '일',
  );
  if (preferred) return preferred.toUpperCase();
  return (trimmed.charAt(0) || '?').toUpperCase();
}

/** 곡·팀·배정 행 왼쪽 글자 마크. 썸네일 데이터가 없을 때의 시각 앵커. */
export function EntityMark({ label, className, tone = 'gradient' }: EntityMarkProps) {
  const letter = markLetter(label);
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-xl font-semibold tabular-nums',
        tone === 'soft' &&
          'bg-area-worship-chip text-area-worship-text ring-1 ring-area-worship/30',
        tone === 'solid' && 'bg-area-worship text-primary-foreground shadow-mark',
        tone === 'gradient' && markToneClass(label),
        className,
      )}
    >
      {letter}
    </span>
  );
}
