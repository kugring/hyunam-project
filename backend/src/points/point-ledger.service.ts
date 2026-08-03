import { HttpStatus, Injectable } from '@nestjs/common';
import { PointDirection, PointHistoryRefType, Prisma } from '@prisma/client';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';

export interface LedgerMutation {
  userId: string;
  direction: PointDirection;
  amount: number; // 항상 양수 (부호는 direction이 결정)
  refType: PointHistoryRefType;
  orderId?: string;
  pointChargeId?: string;
  note?: string;
}

/**
 * 포인트 원장 — 모든 포인트 변경의 단일 통로.
 * 반드시 prisma.$transaction(async (tx) => …) 안에서 tx를 넘겨 호출한다.
 *
 * - 유저 행을 FOR UPDATE로 잠가 동시 주문/충전의 경쟁 조건(오버셀)을 막는다.
 * - user.point 갱신 + PointHistory(이중 FK + balance_after)를 한 트랜잭션에서 기록.
 *   → 불변식 user.point == Σ CREDIT − Σ DEBIT 보장.
 */
@Injectable()
export class PointLedgerService {
  async recordMutation(tx: Prisma.TransactionClient, m: LedgerMutation): Promise<number> {
    // InnoDB 행 잠금 — 같은 유저의 동시 포인트 변경을 직렬화.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${m.userId} FOR UPDATE`;

    const user = await tx.user.findUnique({
      where: { id: m.userId },
      select: { point: true },
    });
    if (!user) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '유저 없음');
    }

    const delta = m.direction === PointDirection.DEBIT ? -m.amount : m.amount;
    const balanceAfter = user.point + delta;
    if (balanceAfter < 0) {
      throw new AppException(ResponseCode.POINT_NOT_ENOUGH, HttpStatus.CONFLICT, '포인트 부족');
    }

    await tx.user.update({ where: { id: m.userId }, data: { point: balanceAfter } });
    await tx.pointHistory.create({
      data: {
        user_id: m.userId,
        direction: m.direction,
        amount: m.amount,
        balance_after: balanceAfter,
        ref_type: m.refType,
        order_id: m.orderId ?? null,
        point_charge_id: m.pointChargeId ?? null,
        note: m.note ?? null,
      },
    });
    return balanceAfter;
  }
}
