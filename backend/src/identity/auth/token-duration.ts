const TOKEN_DURATION_PATTERN = /^(\d+)(ms|s|m|h|d)$/;

const UNIT_MILLISECONDS = {
  ms: 1,
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
} as const;

export function parseTokenDuration(value: string): number {
  const match = TOKEN_DURATION_PATTERN.exec(value);

  if (!match) {
    throw new Error(`유효하지 않은 token TTL 형식입니다: ${value}`);
  }

  const amount = Number(match[1]);
  const unit = match[2] as keyof typeof UNIT_MILLISECONDS;
  const milliseconds = amount * UNIT_MILLISECONDS[unit];

  if (!Number.isSafeInteger(milliseconds) || milliseconds < 1_000) {
    throw new Error(`token TTL은 1초 이상 안전한 정수 범위여야 합니다: ${value}`);
  }

  return milliseconds;
}
