import type { AuthPrincipal } from '@/identity/auth';

import { LedgerController } from './ledger.controller';
import type { LedgerPostingService } from './ledger-posting.service';
import type { LedgerQueryService } from './ledger-query.service';
import type { LedgerReconciliationService } from './ledger-reconciliation.service';

describe('LedgerController', () => {
  it('reverse는 LEDGER_ADJUST 주체의 역거래를 호출한다', async () => {
    const reverse = jest.fn().mockResolvedValue({
      ledgerTransactionId: 90n,
      walletId: 5n,
      balance: 1000n,
      version: 3n,
      replayed: false,
    });
    const controller = new LedgerController(
      { list: jest.fn(), get: jest.fn() } as unknown as LedgerQueryService,
      { reverse } as unknown as LedgerPostingService,
      { reconcileWallet: jest.fn() } as unknown as LedgerReconciliationService,
    );

    await expect(
      controller.reverse({ userId: 11n } as AuthPrincipal, 'idem-r', { id: '8' }),
    ).resolves.toMatchObject({ ledger_transaction_id: '90', wallet_id: '5' });

    expect(reverse).toHaveBeenCalledWith({
      originalTransactionId: 8n,
      idempotencyKey: 'idem-r',
      actorUserId: 11n,
    });
  });
});
