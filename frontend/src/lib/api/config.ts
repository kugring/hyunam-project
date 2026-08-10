/**
 * API 클라이언트 설정.
 *
 * P5 기본: fixture만. `VITE_API_LIVE=true`일 때만 실 fetch.
 * 실연동·토큰 주입은 P7.
 */

export type ApiConfig = {
  /** false면 resources가 fixture를 반환하고 fetch를 호출하지 않는다. */
  live: boolean;
  baseUrl: string;
};

function readEnv(name: string): string | undefined {
  return import.meta.env[name] as string | undefined;
}

export function getApiConfig(): ApiConfig {
  const live = readEnv('VITE_API_LIVE') === 'true';
  const baseUrl = (readEnv('VITE_API_BASE_URL') ?? '').replace(/\/$/, '');
  return { live, baseUrl };
}

/**
 * fixture 단계에서만 보여야 하는 검수용 컨트롤인지.
 *
 * 「수납 확인됨(검수)」처럼 카페지기 행동을 대신하는 버튼이나 fixture PIN 안내는
 * 실서버에 붙는 순간 손님이 스스로 주문을 확정할 수 있게 만든다. 실연동에서는
 * 같은 전환을 소켓 이벤트가 담당하므로 이 게이트로 화면에서 뺀다 (J-03).
 */
export function isFixtureMode(): boolean {
  return !getApiConfig().live;
}

export function assertLiveAllowed(config: ApiConfig = getApiConfig()): void {
  if (!config.live) {
    throw new Error(
      '실 API 호출이 꺼져 있다. fixture를 쓰거나 VITE_API_LIVE=true와 VITE_API_BASE_URL을 설정하라.',
    );
  }
  if (!config.baseUrl) {
    throw new Error('VITE_API_BASE_URL이 비어 있다.');
  }
}
