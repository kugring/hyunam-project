import { JwtService } from '@nestjs/jwt';

import { KioskClientTokenError, KioskClientTokenService } from './kiosk-client-token.service';

describe('KioskClientTokenService', () => {
  const SECRET = 'x'.repeat(32);

  function createService() {
    return new KioskClientTokenService(new JwtService(), {
      get: () => SECRET,
    } as never);
  }

  it('발급·검증이 왕복한다', () => {
    const service = createService();
    const issued = service.issue('kiosk-client-01');
    expect(service.verify(issued.token)).toEqual({
      clientKey: 'kiosk-client-01',
      tokenId: expect.any(String),
    });
  });

  it('형식이 틀린 client_key를 거부한다', () => {
    const service = createService();
    expect(() => service.issue('short')).toThrow(KioskClientTokenError);
  });

  it('다른 audience token을 거부한다', () => {
    const service = createService();
    const forged = new JwtService().sign(
      { sub: 'kiosk-client-01', typ: 'kiosk', jti: 't1' },
      { secret: SECRET, audience: 'other' },
    );
    expect(() => service.verify(forged)).toThrow(KioskClientTokenError);
  });
});
