import { Injectable, NotFoundException } from '@nestjs/common';
import { CafeLedgerTransactionType, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

export interface LedgerEntryView {
  id: string;
  ledger_account_id: string;
  account_type: string;
  direction: string;
  amount: string;
  balance_after: string | null;
}

export interface LedgerTransactionView {
  id: string;
  transaction_type: CafeLedgerTransactionType;
  source_type: string;
  source_id: string;
  reversal_of_transaction_id: string | null;
  actor_user_id: string | null;
  actor_cafe_account_id: string | null;
  metadata: Prisma.JsonValue | null;
  occurred_at: string;
  created_at: string;
  entries: LedgerEntryView[];
}

export interface LedgerTransactionListItemView {
  id: string;
  transaction_type: CafeLedgerTransactionType;
  source_type: string;
  source_id: string;
  reversal_of_transaction_id: string | null;
  actor_user_id: string | null;
  actor_cafe_account_id: string | null;
  occurred_at: string;
  created_at: string;
  wallet_id: string | null;
}

@Injectable()
export class LedgerQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(input: {
    walletId?: bigint;
    transactionType?: CafeLedgerTransactionType;
    from?: Date;
    to?: Date;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<LedgerTransactionListItemView>> {
    const limit = normalizeLimit(input.limit);
    const cursorId =
      input.cursor === undefined ? undefined : BigInt(decodeCursor(input.cursor, 1)[0]!);

    const rows = await this.prisma.cafeLedgerTransaction.findMany({
      where: {
        deleted_at: null,
        ...(input.transactionType === undefined
          ? {}
          : { transaction_type: input.transactionType }),
        ...(input.from === undefined && input.to === undefined
          ? {}
          : {
              occurred_at: {
                ...(input.from === undefined ? {} : { gte: input.from }),
                ...(input.to === undefined ? {} : { lte: input.to }),
              },
            }),
        ...(input.walletId === undefined
          ? {}
          : {
              entries: {
                some: {
                  deleted_at: null,
                  ledgerAccount: {
                    cafe_wallet_id: input.walletId,
                    deleted_at: null,
                  },
                },
              },
            }),
        ...(cursorId === undefined ? {} : { id: { lt: cursorId } }),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: {
        id: true,
        transaction_type: true,
        source_type: true,
        source_id: true,
        reversal_of_transaction_id: true,
        actor_user_id: true,
        actor_cafe_account_id: true,
        occurred_at: true,
        created_at: true,
        entries: {
          where: { deleted_at: null },
          select: {
            ledgerAccount: { select: { cafe_wallet_id: true } },
          },
        },
      },
    });

    const items = rows.map((row) => {
      const walletId =
        row.entries.find((entry) => entry.ledgerAccount.cafe_wallet_id !== null)?.ledgerAccount
          .cafe_wallet_id ?? null;
      return {
        id: row.id.toString(),
        transaction_type: row.transaction_type,
        source_type: row.source_type,
        source_id: row.source_id.toString(),
        reversal_of_transaction_id: row.reversal_of_transaction_id?.toString() ?? null,
        actor_user_id: row.actor_user_id?.toString() ?? null,
        actor_cafe_account_id: row.actor_cafe_account_id?.toString() ?? null,
        occurred_at: row.occurred_at.toISOString(),
        created_at: row.created_at.toISOString(),
        wallet_id: walletId?.toString() ?? null,
      };
    });

    return buildCursorPage(items, limit, (item) => [item.id]);
  }

  async get(transactionId: bigint): Promise<LedgerTransactionView> {
    const row = await this.prisma.cafeLedgerTransaction.findFirst({
      where: { id: transactionId, deleted_at: null },
      select: {
        id: true,
        transaction_type: true,
        source_type: true,
        source_id: true,
        reversal_of_transaction_id: true,
        actor_user_id: true,
        actor_cafe_account_id: true,
        metadata: true,
        occurred_at: true,
        created_at: true,
        entries: {
          where: { deleted_at: null },
          orderBy: { id: 'asc' },
          select: {
            id: true,
            ledger_account_id: true,
            direction: true,
            amount: true,
            balance_after: true,
            ledgerAccount: { select: { account_type: true } },
          },
        },
      },
    });
    if (row === null) throw new NotFoundException('원장 거래를 찾을 수 없습니다.');

    return {
      id: row.id.toString(),
      transaction_type: row.transaction_type,
      source_type: row.source_type,
      source_id: row.source_id.toString(),
      reversal_of_transaction_id: row.reversal_of_transaction_id?.toString() ?? null,
      actor_user_id: row.actor_user_id?.toString() ?? null,
      actor_cafe_account_id: row.actor_cafe_account_id?.toString() ?? null,
      metadata: row.metadata,
      occurred_at: row.occurred_at.toISOString(),
      created_at: row.created_at.toISOString(),
      entries: row.entries.map((entry) => ({
        id: entry.id.toString(),
        ledger_account_id: entry.ledger_account_id.toString(),
        account_type: entry.ledgerAccount.account_type,
        direction: entry.direction,
        amount: entry.amount.toString(),
        balance_after: entry.balance_after?.toString() ?? null,
      })),
    };
  }
}
