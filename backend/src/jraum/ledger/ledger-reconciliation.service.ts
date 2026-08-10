import { Injectable } from '@nestjs/common';
import { CafeLedgerAccountType, LedgerEntryDirection, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { LedgerInputError, LedgerNotFoundError, LedgerUnavailableError } from './ledger.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export interface WalletReconciliationResult {
  walletId: bigint;
  projectedBalance: bigint;
  ledgerBalance: bigint;
  difference: bigint;
  matches: boolean;
}

@Injectable()
export class LedgerReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  async reconcileWallet(
    walletId: bigint,
    occurredAt = new Date(),
  ): Promise<WalletReconciliationResult> {
    this.validateId(walletId);
    if (Number.isNaN(occurredAt.getTime())) {
      throw new LedgerInputError('대사 시각이 유효하지 않습니다.');
    }
    return this.prisma.$transaction(
      async (transaction) => {
        const wallet = await transaction.cafeWallet.findFirst({
          where: {
            id: walletId,
            deleted_at: null,
            cafeAccount: { deleted_at: null },
          },
          select: {
            id: true,
            balance: true,
            customer_ledger_account_id: true,
            customerLedgerAccount: {
              select: {
                id: true,
                account_type: true,
                cafe_wallet_id: true,
                deleted_at: true,
              },
            },
          },
        });
        if (wallet === null) throw new LedgerNotFoundError('대상 활성 Wallet이 없습니다.');
        if (
          wallet.customerLedgerAccount.deleted_at !== null ||
          wallet.customerLedgerAccount.account_type !== CafeLedgerAccountType.CUSTOMER_WALLET ||
          wallet.customerLedgerAccount.cafe_wallet_id !== wallet.id ||
          wallet.customerLedgerAccount.id !== wallet.customer_ledger_account_id
        ) {
          throw new LedgerUnavailableError('Wallet과 CUSTOMER_WALLET 연결이 유효하지 않습니다.');
        }
        const sums = await transaction.cafeLedgerEntry.groupBy({
          by: ['direction'],
          where: {
            ledger_account_id: wallet.customer_ledger_account_id,
            deleted_at: null,
            ledgerTransaction: { deleted_at: null },
          },
          _sum: { amount: true },
        });
        let debit = 0n;
        let credit = 0n;
        for (const sum of sums) {
          const amount = sum._sum.amount ?? 0n;
          if (sum.direction === LedgerEntryDirection.DEBIT) debit += amount;
          if (sum.direction === LedgerEntryDirection.CREDIT) credit += amount;
        }
        const ledgerBalance = credit - debit;
        const difference = wallet.balance - ledgerBalance;
        const result = {
          walletId: wallet.id,
          projectedBalance: wallet.balance,
          ledgerBalance,
          difference,
          matches: difference === 0n,
        };
        if (!result.matches) {
          await Promise.all([
            transaction.auditLog.create({
              data: {
                actor_user_id: null,
                action: 'CAFE_WALLET_RECONCILIATION_MISMATCH',
                target_type: 'CAFE_WALLET',
                target_id: wallet.id,
                occurred_at: occurredAt,
                metadata: {
                  projectedBalance: wallet.balance.toString(10),
                  ledgerBalance: ledgerBalance.toString(10),
                  difference: difference.toString(10),
                },
              },
            }),
            transaction.outboxEvent.create({
              data: {
                aggregate_type: 'CAFE_WALLET',
                aggregate_id: wallet.id,
                event_type: 'CAFE_WALLET_RECONCILIATION_MISMATCH',
                payload: {
                  walletId: wallet.id.toString(10),
                  projectedBalance: wallet.balance.toString(10),
                  ledgerBalance: ledgerBalance.toString(10),
                  difference: difference.toString(10),
                  occurredAt: occurredAt.toISOString(),
                },
              },
            }),
          ]);
        }
        return result;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private validateId(value: bigint): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new LedgerInputError('walletId는 양의 signed BIGINT여야 합니다.');
    }
  }
}
