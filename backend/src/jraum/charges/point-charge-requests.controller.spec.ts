import type { AuthPrincipal } from '@/identity/auth';

import type { CafeKeeperPrincipal } from '../accounts';
import type { PointChargeQueryService } from './point-charge-query.service';
import { PointChargeRequestsController } from './point-charge-requests.controller';
import type { PointChargeService } from './point-charge.service';

describe('PointChargeRequestsController', () => {
  const principal = { userId: 11n } as AuthPrincipal;
  const keeper = { userId: 11n, cafeAccountId: 7n } as CafeKeeperPrincipal;

  it('create는 금액·계정 ID를 bigint로 넘긴다', async () => {
    const createRequest = jest.fn().mockResolvedValue({
      requestId: 3n,
      cafeAccountId: 9n,
      amount: 5000n,
      status: 'WAITING',
      expiresAt: new Date('2026-08-06T00:05:00.000Z'),
      ledgerTransactionId: null,
      replayed: false,
    });
    const controller = new PointChargeRequestsController(
      { createRequest, resolveRequest: jest.fn() } as unknown as PointChargeService,
      { list: jest.fn() } as unknown as PointChargeQueryService,
    );

    await expect(
      controller.create(principal, 'idem-1', {
        cafe_account_id: '9',
        amount: '5000',
        note: '십일조',
      }),
    ).resolves.toMatchObject({ request_id: '3', amount: '5000', replayed: false });

    expect(createRequest).toHaveBeenCalledWith({
      cafeAccountId: 9n,
      amount: 5000n,
      requestedByUserId: 11n,
      idempotencyKey: 'idem-1',
      note: '십일조',
    });
  });

  it('complete는 CafeKeeper principal로 COMPLETE를 호출한다', async () => {
    const resolveRequest = jest.fn().mockResolvedValue({
      requestId: 3n,
      cafeAccountId: 9n,
      amount: 5000n,
      status: 'COMPLETED',
      expiresAt: new Date('2026-08-06T00:05:00.000Z'),
      ledgerTransactionId: 41n,
      replayed: false,
    });
    const controller = new PointChargeRequestsController(
      { createRequest: jest.fn(), resolveRequest } as unknown as PointChargeService,
      { list: jest.fn() } as unknown as PointChargeQueryService,
    );

    await controller.complete(keeper, 'idem-2', { id: '3' });
    expect(resolveRequest).toHaveBeenCalledWith({
      requestId: 3n,
      action: 'COMPLETE',
      actorUserId: 11n,
      idempotencyKey: 'idem-2',
    });
  });
});
