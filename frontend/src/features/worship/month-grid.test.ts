import { describe, expect, it } from 'vitest';
import { buildMonthGrid, monthDateKey, shiftMonth } from '@/features/worship/month-grid';

describe('buildMonthGrid', () => {
  it('앞칸을 요일 수만큼 비운다', () => {
    // 2026-08-01은 토요일이라 앞에 6칸이 빈다.
    const cells = buildMonthGrid(2026, 8);
    expect(cells.slice(0, 6).every((cell) => cell === null)).toBe(true);
    expect(cells[6]).toEqual({ date: '2026-08-01', day: 1 });
  });

  it('1일이 일요일이면 앞칸이 없다', () => {
    // 2026-11-01은 일요일.
    expect(buildMonthGrid(2026, 11)[0]).toEqual({ date: '2026-11-01', day: 1 });
  });

  it('그 달의 마지막 날까지만 만든다', () => {
    const cells = buildMonthGrid(2026, 2).filter((cell) => cell !== null);
    expect(cells).toHaveLength(28);
    expect(cells.at(-1)?.day).toBe(28);
  });

  it('윤년 2월은 29일까지다', () => {
    expect(buildMonthGrid(2028, 2).filter((cell) => cell !== null)).toHaveLength(29);
  });

  it('날짜 키는 두 자리로 채운다 — 문자열 비교가 날짜 순서와 같아야 한다', () => {
    expect(monthDateKey(2026, 8, 9)).toBe('2026-08-09');
    expect(monthDateKey(2026, 12, 25) > monthDateKey(2026, 8, 9)).toBe(true);
  });
});

describe('shiftMonth', () => {
  it('12월 다음은 이듬해 1월이다', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  });

  it('1월 이전은 지난해 12월이다', () => {
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });

  it('여러 달을 한 번에 옮겨도 해가 맞는다', () => {
    expect(shiftMonth(2026, 11, 3)).toEqual({ year: 2027, month: 2 });
  });
});
