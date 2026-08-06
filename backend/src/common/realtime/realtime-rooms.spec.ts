import {
  cafeAccountRoom,
  KEEPER_CAFE_ROOM,
  KIOSK_BROADCAST_ROOM,
  kioskRoom,
  practiceRoom,
} from './realtime-rooms';

describe('realtime room names', () => {
  it('문서 확정 room 이름을 생성한다', () => {
    expect(KEEPER_CAFE_ROOM).toBe('keeper:cafe');
    expect(KIOSK_BROADCAST_ROOM).toBe('kiosk:broadcast');
    expect(kioskRoom('client_01-safe')).toBe('kiosk:client_01-safe');
    expect(cafeAccountRoom(9_007_199_254_740_993n)).toBe(
      'cafeAccount:9007199254740993',
    );
    expect(practiceRoom(7n)).toBe('practice:7');
  });

  it.each(['short', 'contains:colon', '../escape', '한글client01', 'space id'])(
    '잘못된 kiosk client ID %p를 거부한다',
    (clientId) => {
      expect(() => kioskRoom(clientId)).toThrow(RangeError);
    },
  );

  it.each([0n, -1n, 9_223_372_036_854_775_808n])(
    '잘못된 BIGINT room ID %p를 거부한다',
    (id) => {
      expect(() => cafeAccountRoom(id)).toThrow(RangeError);
      expect(() => practiceRoom(id)).toThrow(RangeError);
    },
  );
});
