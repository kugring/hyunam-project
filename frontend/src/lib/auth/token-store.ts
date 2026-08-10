/**
 * 토큰 보관.
 *
 * access는 **메모리**다. 짧게 살고 자주 바뀌므로 디스크에 남길 이유가 없다.
 * refresh는 **localStorage**다 — 새로고침하고도 로그인이 유지되려면 어딘가 남아야 한다.
 *
 * ponytail: localStorage는 XSS에 읽힌다. 더 안전한 건 httpOnly 쿠키지만 백엔드가 토큰을
 * 본문·URL로 주는 계약이라 그 전환은 별도 스텝이다. 지금은 서버가 refresh를 회전시켜
 * (`rotateRefreshToken`) 재사용을 막는 것이 완화책이다.
 */

const REFRESH_KEY = 'hyunam.auth.refresh_token';

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  /** 초 단위 잔여 수명 */
  expires_in: number;
}

let accessToken: string | null = null;
/** access 만료 시각(ms). 만료 직전이면 401을 기다리지 않고 먼저 갱신한다. */
let accessExpiresAt = 0;
const listeners = new Set<() => void>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    // 사파리 프라이빗 등에서 localStorage가 막힐 수 있다. 그 세션은 메모리로만 산다.
    return null;
  }
}

/** access가 곧 만료되는가. 시계 오차를 감안해 10초 여유를 둔다. */
export function isAccessExpiring(): boolean {
  return accessToken === null || Date.now() >= accessExpiresAt - 10_000;
}

export function setTokens(tokens: AuthTokens): void {
  accessToken = tokens.access_token;
  accessExpiresAt = Date.now() + tokens.expires_in * 1000;
  try {
    localStorage.setItem(REFRESH_KEY, tokens.refresh_token);
  } catch {
    /* 저장이 막히면 이 탭에서만 로그인이 유지된다 */
  }
  notify();
}

export function clearTokens(): void {
  accessToken = null;
  accessExpiresAt = 0;
  try {
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    /* 지울 수 없으면 그대로 둔다 — 서버가 이미 폐기했다 */
  }
  notify();
}

/** 로그인 상태로 볼 수 있는가. access가 없어도 refresh가 있으면 되살릴 수 있다. */
export function hasSession(): boolean {
  return accessToken !== null || getRefreshToken() !== null;
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(): void {
  for (const listener of listeners) listener();
}
