import { validateEnvironment } from './environment.schema';

const LONG_SECRET = '0123456789abcdef0123456789abcdef';

function validDevelopmentEnvironment(): Record<string, string> {
  return {
    NODE_ENV: 'development',
    DATABASE_URL: 'mysql://user:password@localhost:3306/hyunam',
    JWT_ACCESS_SECRET: LONG_SECRET,
    JWT_REFRESH_SECRET: `${LONG_SECRET}refresh`,
    OAUTH_KAKAO_CLIENT_ID: 'kakao-client',
    OAUTH_KAKAO_CLIENT_SECRET: `${LONG_SECRET}kakao`,
    OAUTH_KAKAO_REDIRECT_URI: 'http://localhost:4000/api/auth/kakao/callback',
    OAUTH_NAVER_CLIENT_ID: 'naver-client',
    OAUTH_NAVER_CLIENT_SECRET: `${LONG_SECRET}naver`,
    OAUTH_NAVER_REDIRECT_URI: 'http://localhost:4000/api/auth/naver/callback',
    OAUTH_GOOGLE_CLIENT_ID: 'google-client',
    OAUTH_GOOGLE_CLIENT_SECRET: `${LONG_SECRET}google`,
    OAUTH_GOOGLE_REDIRECT_URI: 'http://localhost:4000/api/auth/google/callback',
    PIN_LOOKUP_SECRET: `${LONG_SECRET}pin`,
    FILE_STORAGE_LOCAL_ROOT: './storage',
  };
}

describe('validateEnvironment', () => {
  it('test 환경은 외부 credential 없이 안전한 기본값을 만든다', () => {
    const result = validateEnvironment({ NODE_ENV: 'test' });

    expect(result).toMatchObject({
      NODE_ENV: 'test',
      PORT: 4000,
      APP_TIMEZONE: 'Asia/Seoul',
      CORS_ORIGINS: 'http://localhost:8243',
      JWT_ACCESS_TTL: '15m',
      JWT_REFRESH_TTL: '30d',
      FILE_STORAGE_DRIVER: 'local',
      FILE_MAX_BYTES: 20 * 1024 * 1024,
      OUTBOX_POLL_INTERVAL_MS: 1_000,
      OUTBOX_MAX_RETRIES: 10,
    });
  });

  it('문자열 숫자를 정수 설정으로 변환한다', () => {
    const result = validateEnvironment({
      NODE_ENV: 'test',
      PORT: '4100',
      FILE_MAX_BYTES: '1024',
    });

    expect(result.PORT).toBe(4100);
    expect(result.FILE_MAX_BYTES).toBe(1024);
  });

  it.each([
    ['잘못된 DB protocol', { DATABASE_URL: 'postgresql://localhost/hyunam' }],
    ['잘못된 timezone', { APP_TIMEZONE: 'UTC' }],
    ['범위 밖 port', { PORT: '70000' }],
    ['짧은 secret', { JWT_ACCESS_SECRET: 'short' }],
    ['너무 짧은 outbox poll', { OUTBOX_POLL_INTERVAL_MS: '99' }],
    ['범위 밖 outbox retry', { OUTBOX_MAX_RETRIES: '101' }],
  ])('%s을 거부한다', (_label, invalid) => {
    expect(() => validateEnvironment({ NODE_ENV: 'test', ...invalid })).toThrow();
  });

  it('test 이외 환경의 필수 인프라 설정 누락을 거부한다', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'production' })).toThrow('DATABASE_URL');
  });

  it('OAuth 3사와 필수 인프라가 있으면 development 설정을 승인한다', () => {
    const result = validateEnvironment(validDevelopmentEnvironment());

    expect(result.NODE_ENV).toBe('development');
    expect(result.DATABASE_URL).toMatch(/^mysql:/);
  });
});
