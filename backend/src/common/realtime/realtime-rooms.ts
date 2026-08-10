const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const KIOSK_CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export const KEEPER_CAFE_ROOM = 'keeper:cafe';

/** 모든 키오스크가 메뉴·카탈로그 갱신을 받는 공유 room */
export const KIOSK_BROADCAST_ROOM = 'kiosk:broadcast';

export function kioskRoom(clientId: string): string {
  if (!KIOSK_CLIENT_ID_PATTERN.test(clientId)) {
    throw new RangeError('kiosk client ID는 8~128자의 opaque 식별자여야 합니다.');
  }
  return `kiosk:${clientId}`;
}

export function cafeAccountRoom(cafeAccountId: bigint): string {
  return `cafeAccount:${roomId(cafeAccountId)}`;
}

export function practiceRoom(practiceRoomId: bigint): string {
  return `practice:${roomId(practiceRoomId)}`;
}

function roomId(id: bigint): string {
  if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new RangeError('room ID는 양의 signed BIGINT여야 합니다.');
  }
  return id.toString(10);
}
