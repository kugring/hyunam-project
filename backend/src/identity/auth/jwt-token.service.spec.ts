import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { type AppEnvironment, validateEnvironment } from '@/common/config';

import { JwtTokenService } from './jwt-token.service';
import { RefreshTokenHasher } from './refresh-token-hasher';

const ACCESS_SECRET = 'access-secret-that-is-at-least-32-characters-long';
const REFRESH_SECRET = 'refresh-secret-that-is-at-least-32-characters-long';

function testConfig(overrides: Partial<AppEnvironment> = {}): ConfigService<AppEnvironment, true> {
  return new ConfigService<AppEnvironment, true>(
    validateEnvironment({
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: ACCESS_SECRET,
      JWT_REFRESH_SECRET: REFRESH_SECRET,
      ...overrides,
    }),
  );
}

function createService(overrides: Partial<AppEnvironment> = {}): JwtTokenService {
  return new JwtTokenService(new JwtService(), testConfig(overrides), new RefreshTokenHasher());
}

describe('JwtTokenService', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('User와 UserSession 식별자만 담은 access/refresh pair를 발급한다', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-04T00:00:00.000Z'));
    const jwtService = new JwtService();
    const hasher = new RefreshTokenHasher();
    const service = new JwtTokenService(jwtService, testConfig(), hasher);

    const pair = service.issueTokenPair({ userId: 12n, sessionId: 34n });
    const accessPayload = jwtService.decode(pair.accessToken) as Record<string, unknown>;
    const refreshPayload = jwtService.decode(pair.refreshToken) as Record<string, unknown>;

    expect(accessPayload).toMatchObject({ sub: '12', sid: '34', typ: 'access' });
    expect(refreshPayload).toMatchObject({ sub: '12', sid: '34', typ: 'refresh' });
    expect(accessPayload.jti).not.toBe(refreshPayload.jti);
    expect(accessPayload).not.toHaveProperty('role');
    expect(accessPayload).not.toHaveProperty('level');
    expect(accessPayload).not.toHaveProperty('permission');
    expect(accessPayload).not.toHaveProperty('scope');
    expect(pair.refreshTokenHash).toBe(hasher.digest(pair.refreshToken));
    expect(pair.accessExpiresAt).toEqual(new Date('2026-08-04T00:15:00.000Z'));
    expect(pair.refreshExpiresAt).toEqual(new Date('2026-09-03T00:00:00.000Z'));
  });

  it('각 secret과 예상 typ으로 정상 token을 검증한다', () => {
    const service = createService();
    const pair = service.issueTokenPair({ userId: 1n, sessionId: 2n });

    expect(service.verifyAccessToken(pair.accessToken)).toMatchObject({
      sub: '1',
      sid: '2',
      typ: 'access',
    });
    expect(service.verifyRefreshToken(pair.refreshToken)).toMatchObject({
      sub: '1',
      sid: '2',
      typ: 'refresh',
    });
  });

  it('access와 refresh token의 교차 사용을 거부한다', () => {
    const service = createService();
    const pair = service.issueTokenPair({ userId: 1n, sessionId: 2n });

    expect(() => service.verifyAccessToken(pair.refreshToken)).toThrow(UnauthorizedException);
    expect(() => service.verifyRefreshToken(pair.accessToken)).toThrow(UnauthorizedException);
  });

  it('서명은 맞아도 예상 typ이 다르면 거부한다', () => {
    const jwtService = new JwtService();
    const service = new JwtTokenService(jwtService, testConfig(), new RefreshTokenHasher());
    const forged = jwtService.sign(
      { sub: '1', sid: '2', typ: 'refresh', jti: '56ef1f2d-796f-4b5b-884e-1bc41c124285' },
      { secret: ACCESS_SECRET, expiresIn: '15m' },
    );

    expect(() => service.verifyAccessToken(forged)).toThrow(UnauthorizedException);
  });

  it('HS256 이외의 서명 알고리즘을 거부한다', () => {
    const jwtService = new JwtService();
    const service = new JwtTokenService(jwtService, testConfig(), new RefreshTokenHasher());
    const token = jwtService.sign(
      { sub: '1', sid: '2', typ: 'access', jti: '56ef1f2d-796f-4b5b-884e-1bc41c124285' },
      { algorithm: 'HS384', secret: ACCESS_SECRET, expiresIn: '15m' },
    );

    expect(() => service.verifyAccessToken(token)).toThrow(UnauthorizedException);
  });
  it.each([
    { userId: 0n, sessionId: 1n },
    { userId: 1n, sessionId: -1n },
  ])('양수가 아닌 BIGINT ID를 거부한다: %p', (subject) => {
    expect(() => createService().issueTokenPair(subject)).toThrow('ID는 양수여야 합니다');
  });

  it('access와 refresh secret이 같으면 발급하지 않는다', () => {
    const service = createService({ JWT_REFRESH_SECRET: ACCESS_SECRET });

    expect(() => service.issueTokenPair({ userId: 1n, sessionId: 2n })).toThrow(
      'access와 refresh secret은 달라야 합니다',
    );
  });

  it('test에서도 secret이 없으면 실제 token 작업 시 명확히 실패한다', () => {
    const service = new JwtTokenService(
      new JwtService(),
      new ConfigService<AppEnvironment, true>(validateEnvironment({ NODE_ENV: 'test' })),
      new RefreshTokenHasher(),
    );

    expect(() => service.issueTokenPair({ userId: 1n, sessionId: 2n })).toThrow(
      'JWT_ACCESS_SECRET가 설정되지 않았습니다',
    );
  });
});
