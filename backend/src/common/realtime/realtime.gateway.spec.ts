import { RealtimeGateway } from './realtime.gateway';
import type { RealtimeAuthService } from './realtime-auth.service';
import { REALTIME_SOCKET_PRINCIPAL } from './realtime-principal';
import type { RealtimeRoomAccessService } from './realtime-room-access.service';

describe('RealtimeGateway', () => {
  it('kiosk:issue는 principal을 socket에 붙인다', () => {
    const gateway = new RealtimeGateway(
      {
        issueKioskSession: jest.fn().mockReturnValue({
          issued: {
            kiosk_token: 'tok',
            client_key: 'kiosk-client-01',
            expires_at: '2026-08-06T12:00:00.000Z',
          },
          principal: {
            kind: 'kiosk',
            clientKey: 'kiosk-client-01',
            tokenId: 'jti',
          },
        }),
      } as unknown as RealtimeAuthService,
      {} as RealtimeRoomAccessService,
      { setServer: jest.fn() } as never,
    );
    const client = { data: {} as Record<string | symbol, unknown> };
    const result = gateway.issueKiosk(client as never, { client_key: 'kiosk-client-01' });
    expect(result).toEqual({
      ok: true,
      data: {
        kiosk_token: 'tok',
        client_key: 'kiosk-client-01',
        expires_at: '2026-08-06T12:00:00.000Z',
      },
    });
    expect(client.data[REALTIME_SOCKET_PRINCIPAL]).toEqual({
      kind: 'kiosk',
      clientKey: 'kiosk-client-01',
      tokenId: 'jti',
    });
  });

  it('room:join은 권한 검사 후 join한다', async () => {
    const join = jest.fn();
    const gateway = new RealtimeGateway(
      {} as RealtimeAuthService,
      {
        authorizeJoin: jest.fn().mockResolvedValue('keeper:cafe'),
      } as unknown as RealtimeRoomAccessService,
      { setServer: jest.fn() } as never,
    );
    const client = {
      data: {
        [REALTIME_SOCKET_PRINCIPAL]: { kind: 'user', userId: 11n, sessionId: 22n },
      },
      join,
    } as never;

    await expect(gateway.joinRoom(client, { room: 'keeper:cafe' })).resolves.toEqual({
      ok: true,
      data: { room: 'keeper:cafe' },
    });
    expect(join).toHaveBeenCalledWith('keeper:cafe');
  });
});
