import { parseTokenDuration } from './token-duration';

describe('parseTokenDuration', () => {
  it.each([
    ['1000ms', 1_000],
    ['15s', 15_000],
    ['15m', 900_000],
    ['2h', 7_200_000],
    ['30d', 2_592_000_000],
  ])('%s를 %i 밀리초로 변환한다', (value, expected) => {
    expect(parseTokenDuration(value)).toBe(expected);
  });

  it.each(['', '15', '1w', '-1s', '1.5h', '999ms', '0s'])('%p를 거부한다', (value) => {
    expect(() => parseTokenDuration(value)).toThrow();
  });

  it('Number 안전 정수 범위를 넘는 값을 거부한다', () => {
    expect(() => parseTokenDuration('9007199254740991d')).toThrow('안전한 정수 범위');
  });
});
