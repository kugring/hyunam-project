import { BadRequestException } from '@nestjs/common';

/** 목록 계약은 cursor 하나로 통일한다. offset은 계속 쌓이는 목록에서 페이지가 밀린다. */
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

/** 커서 구성이 바뀌면 올린다. 과거 커서는 그 시점부터 거부된다. */
export const CURSOR_VERSION = 1;

const MAX_CURSOR_LENGTH = 512;

export interface PageInfo {
  has_next: boolean;
  next_cursor: string | null;
  limit: number;
}

export interface CursorPage<T> {
  items: T[];
  page_info: PageInfo;
}

function invalidCursor(): BadRequestException {
  return new BadRequestException({
    code: 'INVALID_CURSOR',
    message: '커서를 확인해 주세요.',
    details: {},
  });
}

function invalidLimit(): BadRequestException {
  return new BadRequestException({
    code: 'INVALID_LIMIT',
    message: `limit은 1~${MAX_PAGE_LIMIT} 정수여야 합니다.`,
    details: {},
  });
}

/** 상한 없는 목록은 그대로 DoS 표면이다. */
export function normalizeLimit(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_PAGE_LIMIT;

  const value =
    typeof raw === 'number' ? raw : typeof raw === 'string' && /^[0-9]+$/.test(raw) ? Number(raw) : Number.NaN;

  if (!Number.isInteger(value) || value < 1 || value > MAX_PAGE_LIMIT) throw invalidLimit();
  return value;
}

/** `has_next`를 별도 count 없이 판정하려고 한 건 더 읽는다. */
export function cursorTake(limit: number): number {
  return limit + 1;
}

export function encodeCursor(parts: readonly string[]): string {
  if (parts.length === 0) throw new RangeError('커서 조각은 1개 이상이어야 합니다.');
  return Buffer.from(JSON.stringify([CURSOR_VERSION, ...parts]), 'utf8').toString('base64url');
}

/**
 * 디코딩 결과를 다시 인코딩해 원본과 비교한다.
 * 클라이언트가 손댄 커서와 비정규 base64·JSON을 같은 자리에서 거른다.
 */
export function decodeCursor(cursor: unknown, expectedParts: number): string[] {
  if (typeof cursor !== 'string' || cursor.length === 0 || cursor.length > MAX_CURSOR_LENGTH) {
    throw invalidCursor();
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw invalidCursor();
  }

  if (!Array.isArray(decoded) || decoded[0] !== CURSOR_VERSION) throw invalidCursor();

  const parts = decoded.slice(1);
  if (parts.length !== expectedParts || !parts.every((part) => typeof part === 'string')) {
    throw invalidCursor();
  }
  if (encodeCursor(parts as string[]) !== cursor) throw invalidCursor();

  return parts as string[];
}

/** `cursorTake(limit)`만큼 읽은 행을 받아 초과분을 다음 커서로 바꾼다. */
export function buildCursorPage<T>(
  rows: readonly T[],
  limit: number,
  cursorOf: (item: T) => readonly string[],
): CursorPage<T> {
  const hasNext = rows.length > limit;
  const items = hasNext ? rows.slice(0, limit) : [...rows];
  const last = items.at(-1);

  return {
    items,
    page_info: {
      has_next: hasNext,
      next_cursor: hasNext && last !== undefined ? encodeCursor(cursorOf(last)) : null,
      limit,
    },
  };
}
