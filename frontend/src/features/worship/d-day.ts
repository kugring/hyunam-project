/**
 * 국내 찬양팀 실무에서 콘티는 **주일 4~5일 전에 확정해 팀원에게 전달**한다.
 * 그래서 홈의 축은 목록이 아니라 D-day다(워십디자인 §3.1).
 */
export const SETLIST_DEADLINE_DAYS = 5;

/** Asia/Seoul 기준 날짜만 남긴 자정. UTC로 그냥 자르면 새벽·저녁 예배가 하루 밀린다. */
export function seoulDateOnly(value: Date): Date {
  const seoul = new Date(value.getTime() + 9 * 60 * 60 * 1000);
  return new Date(
    Date.UTC(seoul.getUTCFullYear(), seoul.getUTCMonth(), seoul.getUTCDate(), 0, 0, 0, 0),
  );
}

/** 오늘부터 예배까지 남은 날. 음수면 지난 예배다. */
export function daysUntil(scheduledAt: string, now: Date): number {
  const target = seoulDateOnly(new Date(scheduledAt)).getTime();
  const today = seoulDateOnly(now).getTime();
  return Math.round((target - today) / 86_400_000);
}

export function formatDDay(days: number): string {
  if (days === 0) return 'D-DAY';
  return days > 0 ? `D-${days}` : `D+${Math.abs(days)}`;
}

/** 콘티 마감이 지났는지. 경고이지 제약이 아니라 표시에만 쓴다. */
export function isSetlistOverdue(days: number): boolean {
  return days >= 0 && days <= SETLIST_DEADLINE_DAYS;
}

export function formatSeoulDateTime(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}
