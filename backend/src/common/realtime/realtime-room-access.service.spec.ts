import { CafeAccountType } from '@prisma/client';

import {
  RealtimeRoomAccessError,
  RealtimeRoomAccessService,
} from './realtime-room-access.service';

describe('RealtimeRoomAccessService', () => {
  it('keeper:cafe는 활성 카페지지만', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 22n })
      .mockResolvedValueOnce({ id: 33n });
    const service = new RealtimeRoomAccessService({
      userSession: { findFirst },
      cafeAccount: { findFirst },
    } as never);

    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'keeper:cafe'),
    ).resolves.toBe('keeper:cafe');
  });

  it('kiosk room은 같은 client_key만', async () => {
    const service = new RealtimeRoomAccessService({} as never);
    await expect(
      service.authorizeJoin(
        { kind: 'kiosk', clientKey: 'kiosk-client-01', tokenId: 't' },
        'kiosk:kiosk-client-01',
      ),
    ).resolves.toBe('kiosk:kiosk-client-01');
    await expect(
      service.authorizeJoin(
        { kind: 'kiosk', clientKey: 'kiosk-client-01', tokenId: 't' },
        'kiosk:other-client-01',
      ),
    ).rejects.toBeInstanceOf(RealtimeRoomAccessError);
  });

  it('cafeAccount room은 pin 계정 일치', async () => {
    const service = new RealtimeRoomAccessService({
      cafeAccount: {
        findFirst: jest.fn().mockResolvedValue({ id: 7n, user_id: 11n }),
      },
    } as never);
    await expect(
      service.authorizeJoin(
        { kind: 'pin', cafeAccountId: 7n, type: 'point_order', tokenId: 't' },
        'cafeAccount:7',
      ),
    ).resolves.toBe('cafeAccount:7');
  });

  it('kiosk:broadcast는 kiosk principal만', async () => {
    const service = new RealtimeRoomAccessService({} as never);
    await expect(
      service.authorizeJoin(
        { kind: 'kiosk', clientKey: 'kiosk-client-01', tokenId: 't' },
        'kiosk:broadcast',
      ),
    ).resolves.toBe('kiosk:broadcast');
    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'kiosk:broadcast'),
    ).rejects.toBeInstanceOf(RealtimeRoomAccessError);
  });

  it('practice room은 deferred', async () => {
    const service = new RealtimeRoomAccessService({} as never);
    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'practice:9'),
    ).rejects.toMatchObject({ code: 'PRACTICE_ROOM_DEFERRED' });
  });

  it('keeper는 타인 cafeAccount room도 가능', async () => {
    const cafeAccountFindFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 7n, user_id: 99n })
      .mockResolvedValueOnce({ id: 33n, account_type: CafeAccountType.USER });
    const service = new RealtimeRoomAccessService({
      userSession: { findFirst: jest.fn().mockResolvedValue({ id: 22n }) },
      cafeAccount: { findFirst: cafeAccountFindFirst },
    } as never);
    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'cafeAccount:7'),
    ).resolves.toBe('cafeAccount:7');
  });
});
