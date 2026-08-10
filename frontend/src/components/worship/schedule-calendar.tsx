import { seoulDateKey } from '@/features/worship/d-day';
import { buildMonthGrid, WEEKDAY_LABELS } from '@/features/worship/month-grid';
import type { Availability, MyAssignment } from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

export type AvailabilityStatus = Availability['status'];

const CYCLE: Array<AvailabilityStatus | null> = [null, 'AVAILABLE', 'MAYBE', 'UNAVAILABLE'];
const STATUS_LABEL: Record<AvailabilityStatus, string> = {
  AVAILABLE: '가능',
  MAYBE: '애매',
  UNAVAILABLE: '불가',
};
const STATUS_TONE: Record<AvailabilityStatus, string> = {
  AVAILABLE: 'bg-success-bg text-success-text border-success-border',
  MAYBE: 'bg-warning-bg text-warning-text border-warning-border',
  UNAVAILABLE: 'bg-destructive-bg text-destructive-text border-destructive-border',
};

/**
 * 예배 일정과 내 가능 여부를 **한 격자 두 층**으로 본다.
 *
 * 예전에는 팀 달력과 내 일정 달력이 따로 있었다. 그런데 팀원이 실제로 궁금한 건
 * 둘의 교차다 — "이 날 예배가 있는데 내가 갈 수 있나". 화면이 나뉘어 있으면
 * 그 답을 머리로 맞춰야 한다.
 *
 * 그래서 예배는 **칸의 바탕**, 내 가능 여부는 **칸 아래 띠**로 겹친다. 예배가 있는 날에
 * 불가를 찍으면 그 칸만 경고 테두리가 생겨 눈에 걸린다.
 *
 * 칸을 누르면 미입력 → 가능 → 애매 → 불가로 돈다. 입력하러 다른 화면에 갈 이유가 없다.
 */
export function ScheduleCalendar({
  year,
  month,
  praises,
  availability,
  onCycle,
  selectedDate,
}: {
  year: number;
  month: number;
  praises: MyAssignment[];
  availability: Map<string, AvailabilityStatus>;
  onCycle: (date: string, next: AvailabilityStatus | null) => void;
  selectedDate: string | null;
}) {
  const cells = buildMonthGrid(year, month);
  const byDate = new Map<string, MyAssignment[]>();
  for (const praise of praises) {
    const key = seoulDateKey(praise.scheduled_at);
    byDate.set(key, [...(byDate.get(key) ?? []), praise]);
  }

  return (
    <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`${year}년 ${month}월 일정`}>
      {WEEKDAY_LABELS.map((label, index) => (
        <div
          key={label}
          className={cn(
            'py-1 text-center text-xs',
            // 주일이 이 달력의 기준선이다. 예배가 거의 그날이라 눈이 먼저 가야 한다.
            index === 0 ? 'font-medium text-foreground' : 'text-muted-foreground',
          )}
        >
          {label}
        </div>
      ))}

      {cells.map((cell, index) => {
        if (cell === null) return <div key={`pad-${index}`} />;

        const dayPraises = byDate.get(cell.date) ?? [];
        const status = availability.get(cell.date) ?? null;
        // 예배가 있는데 못 온다고 찍었다 — 이 조합만 따로 알린다.
        const conflict = dayPraises.length > 0 && status === 'UNAVAILABLE';
        const shaky = dayPraises.length > 0 && status === 'MAYBE';

        return (
          <button
            key={cell.date}
            type="button"
            aria-label={cellLabel(cell.day, dayPraises, status)}
            aria-current={cell.date === selectedDate ? 'date' : undefined}
            onClick={() => onCycle(cell.date, CYCLE[(CYCLE.indexOf(status) + 1) % CYCLE.length])}
            className={cn(
              // 태블릿에서 손가락으로 찍는다.
              'flex min-h-16 flex-col items-stretch gap-1 rounded-lg border p-1.5 text-left',
              'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              dayPraises.length > 0
                ? 'border-[var(--worship-item-border)] bg-[var(--worship-item-hover-bg)]'
                : 'border-transparent bg-[var(--worship-item-bg)] hover:border-[var(--worship-item-border)]',
              conflict && 'ring-2 ring-destructive-border',
              shaky && 'ring-2 ring-warning-border',
              cell.date === selectedDate && 'ring-2 ring-ring',
            )}
          >
            <span className="flex items-baseline justify-between gap-1">
              <span
                className={cn(
                  'text-sm tabular-nums',
                  dayPraises.length > 0 ? 'font-semibold' : 'text-muted-foreground',
                )}
              >
                {cell.day}
              </span>
              {status !== null && (
                <span
                  className={cn(
                    'rounded border px-1 text-[10px] leading-tight',
                    STATUS_TONE[status],
                  )}
                >
                  {STATUS_LABEL[status]}
                </span>
              )}
            </span>

            {dayPraises.map((praise) => (
              <span
                key={praise.praise_id}
                className="truncate rounded bg-primary px-1 py-0.5 text-[10px] font-medium text-primary-foreground"
              >
                {praise.title}
              </span>
            ))}
          </button>
        );
      })}
    </div>
  );
}

function cellLabel(
  day: number,
  praises: MyAssignment[],
  status: AvailabilityStatus | null,
): string {
  const parts = [`${day}일`];
  if (praises.length > 0) parts.push(praises.map((praise) => praise.title).join(', '));
  parts.push(status === null ? '가능 여부 미입력' : STATUS_LABEL[status]);
  if (praises.length > 0 && status === 'UNAVAILABLE') parts.push('예배가 있는 날입니다');
  return parts.join(', ');
}
