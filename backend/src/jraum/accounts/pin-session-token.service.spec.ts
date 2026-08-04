import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { type AppEnvironment, validateEnvironment } from '@/common/config';

import {
  PinSessionTokenError,
  PinSessionTokenService,
} from './pin-session-token.service';

const ACCESS_SECRET = 'access-secret-that-is-at-least-32-characters-long';

function config(secret: string | undefined) {
  return new ConfigService<AppEnvironment, true>(
    validateEnvironment({ NODE_ENV: 'test', JWT_ACCESS_SECRET: secret }),
  );
}

describe('PinSessionTokenService', () => {
  afterEach(() => jest.useRealTimers());

  it.each(['pin_setup', 'point_order'] as const)(
    '%s session은 CafeAccount ID·type·jti만 담고 10분 만료한다',
    (type) => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-04T00:00:00.000Z'));
      const jwt = new JwtService();
      const service = new PinSessionTokenService(jwt, config(ACCESS_SECRET));

      const issued = service.issue(31n, type);
      const decoded = jwt.decode(issued.token) as Record<string, unknown>;

      expect(issued).toMatchObject({
        type,
        cafeAccountId: 31n,
        expiresAt: new Date('2026-08-04T00:10:00.000Z'),
      });
      expect(decoded).toMatchObject({ sub: '31', typ: type, aud: 'hyunam:jraum-pin' });
      expect(decoded).toHaveProperty('jti');
      expect(decoded).not.toHaveProperty('userId');
      expect(decoded).not.toHaveProperty('keeper');
      expect(service.verify(issued.token, type)).toMatchObject({
        cafeAccountId: 31n,
        type,
      });
    },
  );

  it('pin_setup·point_order 교차 사용과 일반 access secret 직접 서명을 거부한다', () => {
    const jwt = new JwtService();
    const service = new PinSessionTokenService(jwt, config(ACCESS_SECRET));
    const issued = service.issue(31n, 'pin_setup');
    expect(() => service.verify(issued.token, 'point_order')).toThrow(PinSessionTokenError);

    const accessLike = jwt.sign(
      { sub: '31', typ: 'point_order', jti: 'id' },
      { secret: ACCESS_SECRET, audience: 'hyunam:jraum-pin', expiresIn: '10m' },
    );
    expect(() => service.verify(accessLike)).toThrow(PinSessionTokenError);
  });

  it('잘못된 ID·type·secret은 fail-closed한다', () => {
    const service = new PinSessionTokenService(new JwtService(), config(ACCESS_SECRET));
    expect(() => service.issue(0n, 'point_order')).toThrow(PinSessionTokenError);
    expect(() => service.issue(1n, 'other' as never)).toThrow(PinSessionTokenError);
    expect(() => new PinSessionTokenService(new JwtService(), config(undefined)).issue(1n, 'point_order'))
      .toThrow(PinSessionTokenError);
  });
});
