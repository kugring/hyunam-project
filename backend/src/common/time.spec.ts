import { kstDayRange, weekStart } from './time';

describe('weekStart (일요일 00:00 KST)', () => {
  it('주중 수요일 → 그 주 일요일 00:00 KST', () => {
    // 2026-07-22(수) 15:00 KST = 2026-07-22T06:00:00Z
    const ws = weekStart(new Date('2026-07-22T06:00:00Z'));
    // 그 주 일요일 = 2026-07-19 00:00 KST = 2026-07-18T15:00:00Z
    expect(ws.toISOString()).toBe('2026-07-18T15:00:00.000Z');
  });

  it('일요일 자정 직후는 그 일요일이 주 시작', () => {
    // 2026-07-19 00:30 KST = 2026-07-18T15:30:00Z
    const ws = weekStart(new Date('2026-07-18T15:30:00Z'));
    expect(ws.toISOString()).toBe('2026-07-18T15:00:00.000Z');
  });

  it('토요일 늦은 시각도 같은 주 일요일', () => {
    // 2026-07-25(토) 23:00 KST = 2026-07-25T14:00:00Z
    const ws = weekStart(new Date('2026-07-25T14:00:00Z'));
    expect(ws.toISOString()).toBe('2026-07-18T15:00:00.000Z');
  });

  it('토→일 경계를 넘으면 다음 주', () => {
    // 2026-07-26(일) 09:00 KST = 2026-07-26T00:00:00Z
    const ws = weekStart(new Date('2026-07-26T00:00:00Z'));
    expect(ws.toISOString()).toBe('2026-07-25T15:00:00.000Z');
  });
});

describe('kstDayRange', () => {
  it('하루 시작/끝을 KST 기준으로 UTC 변환', () => {
    const { start, end } = kstDayRange('2026-07-22');
    // 2026-07-22 00:00 KST = 2026-07-21T15:00:00Z, 23:59:59.999 KST = 2026-07-22T14:59:59.999Z
    expect(start.toISOString()).toBe('2026-07-21T15:00:00.000Z');
    expect(end.toISOString()).toBe('2026-07-22T14:59:59.999Z');
  });
});
