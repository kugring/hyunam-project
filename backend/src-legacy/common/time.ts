/**
 * 시간 유틸 — 주간 무료의 "주" 경계 계산 (정책 §1.1: 일요일 00:00 Asia/Seoul).
 * WeeklyFreeDrinkUsage.week_start의 유니크 근거이므로 전 호출부가 동일 규칙을 써야 한다.
 *
 * 서버 TZ에 의존하지 않도록 UTC 오프셋(+9h)으로 KST 벽시계를 직접 계산한다.
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 주어진 시각이 속한 주의 시작(직전 일요일 00:00 KST)을 UTC Date로 반환. */
export function weekStart(at: Date = new Date()): Date {
  // KST 벽시계로 변환
  const kst = new Date(at.getTime() + KST_OFFSET_MS);
  const dow = kst.getUTCDay(); // 0=일 … 6=토 (KST 기준 요일)
  // KST 자정으로 내림
  const kstMidnight = Date.UTC(
    kst.getUTCFullYear(),
    kst.getUTCMonth(),
    kst.getUTCDate() - dow, // 이번 주 일요일
  );
  // 다시 UTC로 환산
  return new Date(kstMidnight - KST_OFFSET_MS);
}

/** KST 기준 하루의 시작/끝 (목록 필터 from/to — 정책 §8). */
export function kstDayRange(dateStr: string): { start: Date; end: Date } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - KST_OFFSET_MS);
  const end = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - KST_OFFSET_MS);
  return { start, end };
}
