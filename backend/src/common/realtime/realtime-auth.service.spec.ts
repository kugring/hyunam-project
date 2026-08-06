import { RealtimeAuthError, RealtimeAuthService } from './realtime-auth.service';

describe('RealtimeAuthService', () => {
  it('인증 필드가 없으면 null', async () => {
    const service = new RealtimeAuthService({} as never, {} as never, {} as never, {} as never);
    await expect(service.resolveHandshakeAuth({})).resolves.toBeNull();
  });

  it('인증 필드가 둘이면 ambiguous', async () => {
    const service = new RealtimeAuthService({} as never, {} as never, {} as never, {} as never);
    await expect(
      service.resolveHandshakeAuth({ access_token: 'a', pin_session: 'b' }),
    ).rejects.toMatchObject({ code: 'REALTIME_AUTH_AMBIGUOUS' });
  });

  it('JWT 세션이 활성일 때 user principal', async () => {
    const service = new RealtimeAuthService(
      {
        userSession: {
          findFirst: jest.fn().mockResolvedValue({ id: 22n }),
        },
      } as never,
      {
        verifyAccessToken: jest.fn().mockReturnValue({ sub: '11', sid: '22' }),
      } as never,
      {} as never,
      {} as never,
    );
    await expect(service.resolveHandshakeAuth({ access_token: 'tok' })).resolves.toEqual({
      kind: 'user',
      userId: 11n,
      sessionId: 22n,
    });
  });

  it('kiosk:issue는 principal과 token을 함께 반환', () => {
    const service = new RealtimeAuthService(
      {} as never,
      {} as never,
      {} as never,
      {
        issue: jest.fn().mockReturnValue({
          token: 'kiosk-tok',
          clientKey: 'kiosk-client-01',
          expiresAt: new Date('2026-08-06T12:00:00.000Z'),
        }),
        verify: jest.fn().mockReturnValue({
          clientKey: 'kiosk-client-01',
          tokenId: 'jti-1',
        }),
      } as never,
    );
    expect(service.issueKioskSession('kiosk-client-01')).toEqual({
      issued: {
        kiosk_token: 'kiosk-tok',
        client_key: 'kiosk-client-01',
        expires_at: '2026-08-06T12:00:00.000Z',
      },
      principal: {
        kind: 'kiosk',
        clientKey: 'kiosk-client-01',
        tokenId: 'jti-1',
      },
    });
  });

  it('잘못된 access token은 RealtimeAuthError', async () => {
    const service = new RealtimeAuthService(
      {} as never,
      {
        verifyAccessToken: jest.fn(() => {
          throw new Error('bad');
        }),
      } as never,
      {} as never,
      {} as never,
    );
    await expect(service.resolveHandshakeAuth({ access_token: 'bad' })).rejects.toBeInstanceOf(
      RealtimeAuthError,
    );
  });
});
