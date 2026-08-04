import { serializeBigInt } from './bigint.serializer';

describe('serializeBigInt', () => {
  it('중첩 object와 array의 BigInt를 10진 문자열로 바꾼다', () => {
    const input = { id: 9_007_199_254_740_993n, rows: [{ amount: -1200n }] };

    expect(serializeBigInt(input)).toEqual({
      id: '9007199254740993',
      rows: [{ amount: '-1200' }],
    });
    expect(input.id).toBe(9_007_199_254_740_993n);
  });

  it('Date와 Buffer 같은 비-plain object는 유지한다', () => {
    const date = new Date('2026-08-04T00:00:00.000Z');
    const buffer = Buffer.from('현암');

    expect(serializeBigInt(date)).toBe(date);
    expect(serializeBigInt(buffer)).toBe(buffer);
  });
});
