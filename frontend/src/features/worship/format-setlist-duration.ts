/**
 * 콘티 소요시간 표기.
 * `duration_seconds`를 그대로 노출하지 않고 사람이 읽는 형식으로 바꾼다.
 */

/** null/undefined → 「미정」. 예: 270 → 「4분 30초」, 90 → 「1분 30초」, 45 → 「45초」. */
export function formatSetlistDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '미정';
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remain = total % 60;
  if (minutes === 0) return `${remain}초`;
  if (remain === 0) return `${minutes}분`;
  return `${minutes}분 ${remain}초`;
}

/** 헤더·합계용. 예: 「총 18분 20초 (미정 1곡)」. */
export function formatSetlistDurationSummary(
  totalSeconds: number | null | undefined,
  unknownCount: number | null | undefined,
): string {
  const totalLabel =
    totalSeconds == null || !Number.isFinite(totalSeconds)
      ? '총 시간 미정'
      : `총 ${formatSetlistDuration(totalSeconds)}`;
  const unknown = unknownCount ?? 0;
  if (unknown <= 0) return totalLabel;
  return `${totalLabel} (미정 ${unknown}곡)`;
}

/** mm:ss 입력 파싱. 빈 문자열 → null. 1~36000만 유효. */
export function parseDurationInput(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 36000) return 'invalid';
    return seconds;
  }
  const match = /^(\d+):([0-5]?\d)$/.exec(trimmed);
  if (!match) return 'invalid';
  const minutes = Number(match[1]);
  const secs = Number(match[2]);
  const total = minutes * 60 + secs;
  if (!Number.isInteger(total) || total < 1 || total > 36000) return 'invalid';
  return total;
}

/** 편집 필드 기본값. null → ''. 예: 270 → 「4:30」. */
export function durationToInputValue(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '';
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remain = total % 60;
  return `${minutes}:${String(remain).padStart(2, '0')}`;
}
