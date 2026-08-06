import { CafeAccountType } from '@prisma/client';

import * as worshipAccess from '@/worship/access';

import {
  RealtimeRoomAccessError,
  RealtimeRoomAccessService,
} from './realtime-room-access.service';

describe('RealtimeRoomAccessService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function createService(prisma: unknown) {
    return new RealtimeRoomAccessService(prisma as never, {} as never, {} as never);
  }

  it('keeper:cafe는 활성 카페지지만', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 22n })
      .mockResolvedValueOnce({ id: 33n });
    const service = createService({
      userSession: { findFirst },
      cafeAccount: { findFirst },
      practiceRoom: { findFirst: jest.fn() },
    });

    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'keeper:cafe'),
    ).resolves.toBe('keeper:cafe');
  });

  it('kiosk room은 같은 client_key만', async () => {
    const service = createService({
      userSession: { findFirst: jest.fn() },
      cafeAccount: { findFirst: jest.fn() },
      practiceRoom: { findFirst: jest.fn() },
    });
    await expect(
      service.authorizeJoin(
        { kind: 'kiosk', clientKey: 'kiosk-client-01', tokenId: 't' },
        'kiosk:kiosk-client-01',
      ),
    ).resolves.toBe('kiosk:kiosk-client-01');
  });

  it('cafeAccount room은 pin 계정 일치', async () => {
    const service = createService({
      userSession: { findFirst: jest.fn() },
      cafeAccount: {
        findFirst: jest.fn().mockResolvedValue({ id: 7n, user_id: 11n }),
      },
      practiceRoom: { findFirst: jest.fn() },
    });
    await expect(
      service.authorizeJoin(
        { kind: 'pin', cafeAccountId: 7n, type: 'point_order', tokenId: 't' },
        'cafeAccount:7',
      ),
    ).resolves.toBe('cafeAccount:7');
  });

  it('kiosk:broadcast는 kiosk principal만', async () => {
    const service = createService({
      userSession: { findFirst: jest.fn() },
      cafeAccount: { findFirst: jest.fn() },
      practiceRoom: { findFirst: jest.fn() },
    });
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

  it('practice room은 조직 접근 가능하면 통과', async () => {
    jest.spyOn(worshipAccess, 'canAccessWorshipOrganization').mockResolvedValue(true);
    const service = createService({
      userSession: { findFirst: jest.fn().mockResolvedValue({ id: 22n }) },
      cafeAccount: { findFirst: jest.fn() },
      practiceRoom: {
        findFirst: jest.fn().mockResolvedValue({
          praiseSetlist: { praise: { id: 5n } },
          choirSetlist: null,
        }),
      },
    });
    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'practice:9'),
    ).resolves.toBe('practice:9');
  });

  it('practice room 접근 불가면 Forbidden', async () => {
    jest.spyOn(worshipAccess, 'canAccessWorshipOrganization').mockResolvedValue(false);
    const service = createService({
      userSession: { findFirst: jest.fn().mockResolvedValue({ id: 22n }) },
      cafeAccount: { findFirst: jest.fn() },
      practiceRoom: {
        findFirst: jest.fn().mockResolvedValue({
          praiseSetlist: { praise: { id: 5n } },
          choirSetlist: null,
        }),
      },
    });
    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'practice:9'),
    ).rejects.toMatchObject({ code: 'REALTIME_ROOM_FORBIDDEN' });
  });

  it('keeper는 타인 cafeAccount room도 가능', async () => {
    const cafeAccountFindFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 7n, user_id: 99n })
      .mockResolvedValueOnce({ id: 33n, account_type: CafeAccountType.USER });
    const service = createService({
      userSession: { findFirst: jest.fn().mockResolvedValue({ id: 22n }) },
      cafeAccount: { findFirst: cafeAccountFindFirst },
      practiceRoom: { findFirst: jest.fn() },
    });
    await expect(
      service.authorizeJoin({ kind: 'user', userId: 11n, sessionId: 22n }, 'cafeAccount:7'),
    ).resolves.toBe('cafeAccount:7');
  });
});
