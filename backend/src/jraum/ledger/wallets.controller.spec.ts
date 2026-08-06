import { CafeLedgerTransactionType } from '@prisma/client';

import type { CafeKeeperPrincipal } from '../accounts';
import type { LedgerPostingService } from './ledger-posting.service';
import { WalletsController } from './wallets.controller';

describe('WalletsController', () => {
  it('manualAdjust는 MANUAL_ADJUSTMENT와 LEDGER_ADJUST actor를 넘긴다', async () => {
    const post = jest.fn().mockResolvedValue({
      ledgerTransactionId: 12n,
      walletId: 5n,
      balance: 4500n,
      version: 2n,
      replayed: false,
    });
    const controller = new WalletsController({ post } as unknown as LedgerPostingService);
    const keeper = { userId: 11n, cafeAccountId: 7n } as CafeKeeperPrincipal;

    await controller.manualAdjust(keeper, 'idem-m', { id: '5' }, {
      wallet_delta: '-500',
      reference_id: '99',
      note: '정정',
    });

    expect(post).toHaveBeenCalledWith({
      walletId: 5n,
      transactionType: CafeLedgerTransactionType.MANUAL_ADJUSTMENT,
      walletDelta: -500n,
      sourceType: 'MANUAL_ADJUSTMENT',
      sourceId: 99n,
      idempotencyKey: 'idem-m',
      actorUserId: 11n,
      actorCafeAccountId: 7n,
      metadata: { note: '정정' },
    });
  });
});
