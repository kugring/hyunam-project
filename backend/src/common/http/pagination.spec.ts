import { BadRequestException } from '@nestjs/common';

import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  DEFAULT_PAGE_LIMIT,
  encodeCursor,
  MAX_PAGE_LIMIT,
  normalizeLimit,
} from './pagination';

function errorCode(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return ((error as BadRequestException).getResponse() as { code: string }).code;
  }
  throw new Error('오류가 발생하지 않았습니다.');
}

describe('normalizeLimit', () => {
  it('없거나 빈 값은 기본 limit이다', () => {
    expect(normalizeLimit(undefined)).toBe(DEFAULT_PAGE_LIMIT);
    expect(normalizeLimit(null)).toBe(DEFAULT_PAGE_LIMIT);
    expect(normalizeLimit('')).toBe(DEFAULT_PAGE_LIMIT);
  });

  it('숫자와 숫자 문자열을 모두 받는다', () => {
    expect(normalizeLimit(1)).toBe(1);
    expect(normalizeLimit('50')).toBe(50);
    expect(normalizeLimit(MAX_PAGE_LIMIT)).toBe(MAX_PAGE_LIMIT);
  });

  it('상한 초과·0·음수·소수·비숫자는 거부한다', () => {
    for (const value of [0, -1, 1.5, MAX_PAGE_LIMIT + 1, '0', '1e2', ' 20', '20.0', 'twenty', {}]) {
      expect(errorCode(() => normalizeLimit(value))).toBe('INVALID_LIMIT');
    }
  });
});

describe('cursorTake', () => {
  it('has_next 판정용으로 한 건 더 읽는다', () => {
    expect(cursorTake(20)).toBe(21);
  });
});

describe('encodeCursor / decodeCursor', () => {
  it('조각을 그대로 왕복한다', () => {
    const cursor = encodeCursor(['2026-08-06T00:00:00.000Z', '41']);

    expect(cursor).not.toContain('=');
    expect(decodeCursor(cursor, 2)).toEqual(['2026-08-06T00:00:00.000Z', '41']);
  });

  it('빈 조각 배열은 서버 프로그래밍 오류다', () => {
    expect(() => encodeCursor([])).toThrow(RangeError);
  });

  it('조각 수가 기대와 다르면 거부한다', () => {
    expect(errorCode(() => decodeCursor(encodeCursor(['41']), 2))).toBe('INVALID_CURSOR');
  });

  it('version이 다른 커서를 거부한다', () => {
    const foreign = Buffer.from(JSON.stringify([2, '41']), 'utf8').toString('base64url');

    expect(errorCode(() => decodeCursor(foreign, 1))).toBe('INVALID_CURSOR');
  });

  it('비정규 JSON·문자열 아닌 조각·손댄 base64를 거부한다', () => {
    const spaced = Buffer.from('[1, "41"]', 'utf8').toString('base64url');
    const numeric = Buffer.from(JSON.stringify([1, 41]), 'utf8').toString('base64url');

    expect(errorCode(() => decodeCursor(spaced, 1))).toBe('INVALID_CURSOR');
    expect(errorCode(() => decodeCursor(numeric, 1))).toBe('INVALID_CURSOR');
    expect(errorCode(() => decodeCursor('!!not-base64!!', 1))).toBe('INVALID_CURSOR');
  });

  it('빈 문자열·문자열 아닌 값·과도한 길이를 거부한다', () => {
    expect(errorCode(() => decodeCursor('', 1))).toBe('INVALID_CURSOR');
    expect(errorCode(() => decodeCursor(41, 1))).toBe('INVALID_CURSOR');
    expect(errorCode(() => decodeCursor('a'.repeat(513), 1))).toBe('INVALID_CURSOR');
  });
});

describe('buildCursorPage', () => {
  const cursorOf = (item: { id: string }) => [item.id];

  it('limit 초과분을 잘라내고 다음 커서를 만든다', () => {
    const rows = [{ id: '1' }, { id: '2' }, { id: '3' }];

    const page = buildCursorPage(rows, 2, cursorOf);

    expect(page.items).toEqual([{ id: '1' }, { id: '2' }]);
    expect(page.page_info).toEqual({
      has_next: true,
      next_cursor: encodeCursor(['2']),
      limit: 2,
    });
  });

  it('마지막 페이지는 다음 커서를 주지 않는다', () => {
    const page = buildCursorPage([{ id: '1' }, { id: '2' }], 2, cursorOf);

    expect(page.page_info).toEqual({ has_next: false, next_cursor: null, limit: 2 });
  });

  it('빈 목록도 계약을 지킨다', () => {
    const page = buildCursorPage([], 20, cursorOf);

    expect(page.items).toEqual([]);
    expect(page.page_info).toEqual({ has_next: false, next_cursor: null, limit: 20 });
  });

  it('입력 배열을 바꾸지 않는다', () => {
    const rows = [{ id: '1' }, { id: '2' }];

    buildCursorPage(rows, 1, cursorOf);

    expect(rows).toHaveLength(2);
  });
});
