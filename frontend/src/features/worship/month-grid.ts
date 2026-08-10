/**
 * 월 달력 격자.
 *
 * 내 일정(가용성 입력)과 팀 홈(예배 배치)이 같은 격자를 쓴다. 한쪽만 일요일 시작이거나
 * 앞칸 패딩이 다르면 같은 달을 두 화면에서 다르게 읽게 된다.
 */

export type MonthCell = { date: string; day: number } | null;

/** 일요일 시작. 앞은 `null`로 채워 요일을 맞춘다. */
export function buildMonthGrid(year: number, month: number): MonthCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = first.getUTCDay();

  const cells: MonthCell[] = Array.from({ length: pad }, () => null);
  for (let day = 1; day <= lastDay; day += 1) {
    cells.push({ date: monthDateKey(year, month, day), day });
  }
  return cells;
}

export function monthDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** 달을 앞뒤로 옮긴다. 12월 다음이 이듬해 1월이 되도록 Date에 계산을 맡긴다. */
export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const next = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 };
}
