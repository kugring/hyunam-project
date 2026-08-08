import { getApiConfig } from '@/lib/api/config';
import {
  clearTokens,
  getRefreshToken,
  setTokens,
  type AuthTokens,
} from '@/lib/auth/token-store';

/**
 * access 재발급.
 *
 * **한 번에 하나만 돈다.** 서버가 refresh를 회전시키므로(`rotateRefreshToken`) 같은
 * 토큰으로 두 번 부르면 두 번째는 이미 폐기된 걸 쓴다.
 *
 * 화면 하나가 API를 병렬로 서너 개 부르는 건 흔하다 — 예배 상세는 4개다. access가
 * 만료된 순간 그 넷이 동시에 401을 받고 각자 갱신하면 하나만 성공하고 나머지는
 * 로그아웃된다. 그래서 진행 중인 요청이 있으면 새로 부르지 않고 함께 기다린다.
 */
let inFlight: Promise<boolean> | null = null;

export function refreshAccessToken(): Promise<boolean> {
  if (inFlight !== null) return inFlight;

  inFlight = run().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function run(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (refreshToken === null) return false;

  const config = getApiConfig();
  if (!config.live || config.baseUrl === '') return false;

  try {
    const response = await fetch(`${config.baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      credentials: 'include',
    });
    if (!response.ok) {
      // 회전에 실패했으면 그 refresh는 죽었다. 붙잡고 있어도 계속 401이라 지운다.
      clearTokens();
      return false;
    }
    const json = (await response.json()) as { data?: AuthTokens };
    if (json.data === undefined) {
      clearTokens();
      return false;
    }
    setTokens(json.data);
    return true;
  } catch {
    // 네트워크 오류는 토큰 문제가 아니다. 지우면 잠깐 끊긴 것만으로 로그아웃된다.
    return false;
  }
}
