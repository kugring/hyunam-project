import { createHmac } from 'crypto';
import * as argon2 from 'argon2';

/**
 * PIN 처리 — 정책 §4.2.
 * - pin_hash: 검증용(argon2, 솔트 포함, 역산 불가)
 * - pin_lookup: 조회용(결정적 HMAC). 평문 PIN을 그대로 인덱싱하지 않으면서
 *   "이 PIN을 가진 유저" 조회 + 전역 유니크 강제를 가능하게 한다.
 *
 * HMAC 키는 전용 PIN_LOOKUP_SECRET을 사용(JWT_SECRET과 분리 — JWT 로테이션이
 * PIN 로그인을 깨지 않게).
 */
export function pinLookup(pin: string, secret: string): string {
  return createHmac('sha256', secret).update(pin).digest('hex');
}

export function hashPin(pin: string): Promise<string> {
  return argon2.hash(pin);
}

export function verifyPin(hash: string, pin: string): Promise<boolean> {
  return argon2.verify(hash, pin);
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

/** PIN 형식 검증: 4자리 숫자 */
export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}
