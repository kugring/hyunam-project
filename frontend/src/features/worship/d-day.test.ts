import { describe, expect, it } from 'vitest';
import {
  daysUntil,
  formatDDay,
  isSetlistOverdue,
  seoulDateKey,
  seoulDateOnly,
  SETLIST_DEADLINE_DAYS,
} from '@/features/worship/d-day';

describe('서울 날짜 계산', () => {
  it('UTC 오후는 서울에서 다음 날이다', () => {
    // 2026-08-09T20:00Z = 서울 2026-08-10 05:00. UTC로 그냥 자르면 8/9로 밀린다.
    expect(seoulDateKey('2026-08-09T20:00:00.000Z')).toBe('2026-08-10');
  });

  it('주일 오전 11시 예배는 UTC로 새벽 2시다', () => {
    expect(seoulDateKey('2026-08-09T02:00:00.000Z')).toBe('2026-08-09');
  });

  it('자정 직전·직후가 같은 서울 날짜로 뭉치지 않는다', () => {
    expect(seoulDateKey('2026-08-09T14:59:00.000Z')).toBe('2026-08-09');
    expect(seoulDateKey('2026-08-09T15:00:00.000Z')).toBe('2026-08-10');
  });

  it('seoulDateOnly는 서울 날짜의 UTC 자정을 준다', () => {
    expect(seoulDateOnly(new Date('2026-08-09T20:00:00.000Z')).toISOString()).toBe(
      '2026-08-10T00:00:00.000Z',
    );
  });
});

describe('D-day', () => {
  const now = new Date('2026-08-08T05:00:00.000Z'); // 서울 8/8 14:00

  it('내일 예배는 D-1이다', () => {
    expect(daysUntil('2026-08-09T02:00:00.000Z', now)).toBe(1);
  });

  it('같은 날이면 0이고 D-DAY로 쓴다', () => {
    expect(daysUntil('2026-08-08T09:00:00.000Z', now)).toBe(0);
    expect(formatDDay(0)).toBe('D-DAY');
  });

  it('지난 예배는 음수이고 D+로 쓴다', () => {
    expect(daysUntil('2026-08-05T02:00:00.000Z', now)).toBe(-3);
    expect(formatDDay(-3)).toBe('D+3');
  });

  it('시각이 아니라 서울 날짜로 센다', () => {
    // 서울 8/8 23:00에서 보면 8/9 예배는 몇 시든 D-1이다.
    const late = new Date('2026-08-08T14:00:00.000Z');
    expect(daysUntil('2026-08-09T00:30:00.000Z', late)).toBe(1); // 서울 8/9 09:30
    expect(daysUntil('2026-08-09T12:00:00.000Z', late)).toBe(1); // 서울 8/9 21:00
    // 서울 기준 자정을 넘으면 하루가 더 는다.
    expect(daysUntil('2026-08-09T22:00:00.000Z', late)).toBe(2); // 서울 8/10 07:00
  });
});

describe('콘티 마감 경고', () => {
  it('마감일 안쪽이면 경고 대상이다', () => {
    expect(isSetlistOverdue(SETLIST_DEADLINE_DAYS)).toBe(true);
    expect(isSetlistOverdue(0)).toBe(true);
  });

  it('아직 먼 예배와 지난 예배는 경고하지 않는다', () => {
    expect(isSetlistOverdue(SETLIST_DEADLINE_DAYS + 1)).toBe(false);
    // 지난 예배까지 "콘티 늦었다"고 하면 홈이 과거 경고로 덮인다.
    expect(isSetlistOverdue(-1)).toBe(false);
  });
});
