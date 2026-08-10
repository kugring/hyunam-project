import { Injectable } from '@nestjs/common';
import {
  CafeAccountType,
  PointChargeRequestStatus,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '@/common/database';
import {
  buildCursorPage,
  cursorTake,
  decodeCursor,
  type CursorPage,
  normalizeLimit,
} from '@/common/http';

export interface PointChargeRequestView {
  id: string;
  cafe_account_id: string;
  amount: string;
  status: PointChargeRequestStatus;
  requested_by_user_id: string | null;
  resolved_by_user_id: string | null;
  expires_at: string;
  resolved_at: string | null;
  ledger_transaction_id: string | null;
  note: string | null;
  created_at: string;
}

@Injectable()
export class PointChargeQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(input: {
    actorUserId: bigint;
    cafeAccountId?: bigint;
    status?: PointChargeRequestStatus;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<PointChargeRequestView>> {
    const keeper = await this.isKeeper(input.actorUserId);
    const limit = normalizeLimit(input.limit);
    const cursorId =
      input.cursor === undefined ? undefined : BigInt(decodeCursor(input.cursor, 1)[0]!);

    const ownershipFilter: Prisma.PointChargeRequestWhereInput = keeper
      ? {}
      : {
          cafeAccount: {
            account_type: CafeAccountType.USER,
            user_id: input.actorUserId,
            deleted_at: null,
          },
        };

    const rows = await this.prisma.pointChargeRequest.findMany({
      where: {
        deleted_at: null,
        ...ownershipFilter,
        ...(input.cafeAccountId === undefined
          ? {}
          : { cafe_account_id: input.cafeAccountId }),
        ...(input.status === undefined ? {} : { status: input.status }),
        ...(cursorId === undefined ? {} : { id: { lt: cursorId } }),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: chargeSelect,
    });

    return buildCursorPage(rows.map(toView), limit, (item) => [item.id]);
  }

  private async isKeeper(userId: bigint): Promise<boolean> {
    const account = await this.prisma.cafeAccount.findFirst({
      where: {
        account_type: CafeAccountType.USER,
        user_id: userId,
        is_keeper: true,
        deleted_at: null,
      },
      select: { id: true },
    });
    return account !== null;
  }
}

const chargeSelect = {
  id: true,
  cafe_account_id: true,
  amount: true,
  status: true,
  requested_by_user_id: true,
  resolved_by_user_id: true,
  expires_at: true,
  resolved_at: true,
  ledger_transaction_id: true,
  note: true,
  created_at: true,
} satisfies Prisma.PointChargeRequestSelect;

type ChargeRow = Prisma.PointChargeRequestGetPayload<{ select: typeof chargeSelect }>;

function toView(row: ChargeRow): PointChargeRequestView {
  return {
    id: row.id.toString(),
    cafe_account_id: row.cafe_account_id.toString(),
    amount: row.amount.toString(),
    status: row.status,
    requested_by_user_id: row.requested_by_user_id?.toString() ?? null,
    resolved_by_user_id: row.resolved_by_user_id?.toString() ?? null,
    expires_at: row.expires_at.toISOString(),
    resolved_at: row.resolved_at?.toISOString() ?? null,
    ledger_transaction_id: row.ledger_transaction_id?.toString() ?? null,
    note: row.note,
    created_at: row.created_at.toISOString(),
  };
}
