import { Injectable, NotFoundException } from '@nestjs/common';
import { CafeAccountType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

export interface CafeAccountView {
  id: string;
  account_type: CafeAccountType;
  user_id: string | null;
  team_id: string | null;
  display_name: string;
  pin_change_required: boolean;
  is_keeper: boolean;
  balance: string;
}

export interface CafeWalletView {
  cafe_account_id: string;
  wallet_id: string;
  balance: string;
}

@Injectable()
export class CafeAccountQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listAccounts(input: {
    q?: string;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<CafeAccountView>> {
    const limit = normalizeLimit(input.limit);
    const q = normalizeQuery(input.q);
    const rows = await this.prisma.cafeAccount.findMany({
      where: {
        deleted_at: null,
        ...(input.cursor !== undefined && input.cursor !== ''
          ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
          : {}),
        ...(q === null ? {} : { display_name: { contains: q } }),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: accountSelect,
    });
    return buildCursorPage(rows.map(toAccountView), limit, (item) => [item.id]);
  }

  async getAccount(accountId: bigint): Promise<CafeAccountView> {
    const row = await this.prisma.cafeAccount.findFirst({
      where: { id: accountId, deleted_at: null },
      select: accountSelect,
    });
    if (row === null) throw new NotFoundException('CafeAccount를 찾을 수 없습니다.');
    return toAccountView(row);
  }

  async getWallet(accountId: bigint): Promise<CafeWalletView> {
    const row = await this.prisma.cafeAccount.findFirst({
      where: { id: accountId, deleted_at: null },
      select: {
        id: true,
        wallet: { select: { id: true, balance: true, deleted_at: true } },
      },
    });
    if (row === null || row.wallet === null || row.wallet.deleted_at !== null) {
      throw new NotFoundException('CafeWallet을 찾을 수 없습니다.');
    }
    return {
      cafe_account_id: row.id.toString(),
      wallet_id: row.wallet.id.toString(),
      balance: row.wallet.balance.toString(),
    };
  }
}

const accountSelect = {
  id: true,
  account_type: true,
  user_id: true,
  team_id: true,
  display_name: true,
  pin_change_required: true,
  is_keeper: true,
  wallet: { select: { balance: true, deleted_at: true } },
} as const;

function toAccountView(row: {
  id: bigint;
  account_type: CafeAccountType;
  user_id: bigint | null;
  team_id: bigint | null;
  display_name: string;
  pin_change_required: boolean;
  is_keeper: boolean;
  wallet: { balance: bigint; deleted_at: Date | null } | null;
}): CafeAccountView {
  return {
    id: row.id.toString(),
    account_type: row.account_type,
    user_id: row.user_id?.toString() ?? null,
    team_id: row.team_id?.toString() ?? null,
    display_name: row.display_name,
    pin_change_required: row.pin_change_required,
    is_keeper: row.is_keeper,
    balance:
      row.wallet === null || row.wallet.deleted_at !== null
        ? '0'
        : row.wallet.balance.toString(),
  };
}

function normalizeQuery(q: string | undefined): string | null {
  if (q === undefined) return null;
  const trimmed = q.trim();
  return trimmed.length === 0 ? null : trimmed;
}
