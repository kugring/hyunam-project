/**
 * 표시 형식
 *
 * 통화·포인트·시간을 화면마다 다르게 찍지 않도록 한곳에 모은다.
 * 타임존은 Asia/Seoul로 고정한다 (CLAUDE.md 스택 규칙).
 */

const KRW = new Intl.NumberFormat('ko-KR');

/** 3,500원 */
export function formatWon(amount: number): string {
  return `${KRW.format(amount)}원`;
}

/** 92,000 P */
export function formatPoint(amount: number): string {
  return `${KRW.format(amount)} P`;
}

/** 원장 증감 표시. 부호를 반드시 붙여 색 없이도 방향을 알 수 있게 한다. */
export function formatSignedPoint(amount: number): string {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return `${sign}${KRW.format(Math.abs(amount))} P`;
}

const KST_DATE_TIME = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** 2026.08.03 14:30 */
export function formatKstDateTime(value: Date | string): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return KST_DATE_TIME.format(d).replace(/\. /g, '.').replace(/\.$/, '');
}

/** 남은 시간을 4:59 형태로. 현금 요청 5분 카운트다운에 쓴다. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
