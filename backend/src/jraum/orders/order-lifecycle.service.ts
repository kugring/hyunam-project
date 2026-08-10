import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import {
  CafeAccountType,
  CafeLedgerTransactionType,
  CafeOrderStatus,
  PaymentMethod,
  Prisma,
  WeeklyFreeUsageType,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import { LedgerPostingService } from '../ledger';
import {
  OrderConcurrencyError,
  OrderConflictError,
  OrderInputError,
  OrderNotFoundError,
  OrderPermissionError,
  OrderStateConflictError,
  OrderUnavailableError,
} from './order.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export type OrderTransitionAction = 'COMPLETE' | 'CANCEL' | 'REFUND';

export interface TransitionOrderInput {
  orderId: bigint;
  actorUserId: bigint;
  action: OrderTransitionAction;
  idempotencyKey: string;
  reason?: string | null;
  occurredAt?: Date;
}

export interface OrderTransitionResult {
  orderId: bigint;
  statusHistoryId: bigint;
  fromStatus: CafeOrderStatus;
  toStatus: CafeOrderStatus;
  ledgerTransactionId: bigint | null;
  weeklyFreeReversalId: bigint | null;
  replayed: boolean;
}

interface NormalizedTransition extends TransitionOrderInput {
  idempotencyKey: string;
  reason: string | null;
  occurredAt: Date;
  fingerprint: string;
}

const ACTION_RULES: Record<
  OrderTransitionAction,
  {
    from: CafeOrderStatus;
    to: CafeOrderStatus;
    ledgerType?:
      | typeof CafeLedgerTransactionType.ORDER_CANCELLATION
      | typeof CafeLedgerTransactionType.ORDER_REFUND;
  }
> = {
  COMPLETE: { from: CafeOrderStatus.WAITING, to: CafeOrderStatus.COMPLETED },
  CANCEL: {
    from: CafeOrderStatus.WAITING,
    to: CafeOrderStatus.CANCELLED,
    ledgerType: CafeLedgerTransactionType.ORDER_CANCELLATION,
  },
  REFUND: {
    from: CafeOrderStatus.COMPLETED,
    to: CafeOrderStatus.REFUNDED,
    ledgerType: CafeLedgerTransactionType.ORDER_REFUND,
  },
};

@Injectable()
export class OrderLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerPostingService,
  ) {}

  transition(input: TransitionOrderInput): Promise<OrderTransitionResult> {
    const command = this.normalize(input);
    return this.execute(command);
  }

  private async execute(command: NormalizedTransition): Promise<OrderTransitionResult> {
    const replay = await this.findReplay(
      command.idempotencyKey,
      command.fingerprint,
      this.prisma,
    );
    if (replay !== null) return replay;
    const rule = ACTION_RULES[command.action];

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const transactionReplay = await this.findReplay(
            command.idempotencyKey,
            command.fingerprint,
            transaction,
          );
          if (transactionReplay !== null) return transactionReplay;
          await this.requireKeeper(transaction, command.actorUserId);
          const order = await transaction.cafeOrder.findFirst({
            where: { id: command.orderId, deleted_at: null },
            select: {
              id: true,
              status: true,
              payment_method: true,
              total_amount: true,
              cafe_account_id: true,
              cafeAccount: {
                select: {
                  deleted_at: true,
                  wallet: { select: { id: true, deleted_at: true } },
                },
              },
              weeklyFreeUsages: {
                where: {
                  usage_type: WeeklyFreeUsageType.APPLIED,
                  deleted_at: null,
                  reversedBy: {
                    none: { usage_type: WeeklyFreeUsageType.REVERSED, deleted_at: null },
                  },
                },
                select: { id: true, amount: true, week_start: true },
              },
            },
          });
          if (order === null) throw new OrderNotFoundError('활성 주문이 없습니다.');
          if (order.status !== rule.from) {
            throw new OrderStateConflictError(
              `${command.action}에 필요한 주문 상태는 ${rule.from}입니다.`,
            );
          }
          if (order.total_amount < 0n) {
            throw new OrderUnavailableError('주문 총액이 음수입니다.');
          }
          if (order.weeklyFreeUsages.length > 1) {
            throw new OrderUnavailableError('미보정 WEEKLY_FREE APPLIED가 둘 이상입니다.');
          }
          const updated = await transaction.cafeOrder.updateMany({
            where: { id: order.id, status: rule.from, deleted_at: null },
            data: {
              status: rule.to,
              ...(command.action === 'COMPLETE' ? { completed_at: command.occurredAt } : {}),
              ...(command.action === 'CANCEL' ? { cancelled_at: command.occurredAt } : {}),
              ...(command.action === 'REFUND' ? { refunded_at: command.occurredAt } : {}),
            },
          });
          if (updated.count !== 1) {
            throw new OrderConcurrencyError('주문 상태 CAS 경쟁이 발생했습니다.');
          }
          const history = await transaction.cafeOrderStatusHistory.create({
            data: {
              order_id: order.id,
              from_status: rule.from,
              to_status: rule.to,
              idempotency_key: command.idempotencyKey,
              idempotency_fingerprint: command.fingerprint,
              changed_by_user_id: command.actorUserId,
              reason: command.reason,
              occurred_at: command.occurredAt,
            },
            select: { id: true },
          });
          const ledgerTransactionId = await this.returnPointPayment(
            transaction,
            command,
            order,
            rule.ledgerType,
          );
          const weeklyFreeReversalId = rule.ledgerType === undefined
            ? null
            : await this.reverseWeeklyFree(transaction, order.id, order.cafe_account_id, order.weeklyFreeUsages);
          await Promise.all([
            transaction.auditLog.create({
              data: {
                actor_user_id: command.actorUserId,
                action: `CAFE_ORDER_${rule.to}`,
                target_type: 'CAFE_ORDER',
                target_id: order.id,
                occurred_at: command.occurredAt,
              },
            }),
            transaction.outboxEvent.create({
              data: {
                aggregate_type: 'CAFE_ORDER',
                aggregate_id: order.id,
                event_type: 'CAFE_ORDER_STATUS_CHANGED',
                payload: {
                  orderId: order.id.toString(10),
                  statusHistoryId: history.id.toString(10),
                  fromStatus: rule.from,
                  toStatus: rule.to,
                  occurredAt: command.occurredAt.toISOString(),
                },
              },
            }),
          ]);
          return {
            orderId: order.id,
            statusHistoryId: history.id,
            fromStatus: rule.from,
            toStatus: rule.to,
            ledgerTransactionId,
            weeklyFreeReversalId,
            replayed: false,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (this.isPrismaError(error, 'P2002')) {
        const replay = await this.findReplay(
          command.idempotencyKey,
          command.fingerprint,
          this.prisma,
        );
        if (replay !== null) return replay;
        throw new OrderConflictError('주문 상태 전이 고유성 충돌이 발생했습니다.');
      }
      if (this.isPrismaError(error, 'P2034')) {
        throw new OrderConcurrencyError('주문 상태 전이 직렬화 경쟁이 발생했습니다.');
      }
      throw error;
    }
  }

  private async returnPointPayment(
    transaction: Prisma.TransactionClient,
    command: NormalizedTransition,
    order: {
      id: bigint;
      payment_method: PaymentMethod;
      total_amount: bigint;
      cafe_account_id: bigint | null;
      cafeAccount: { deleted_at: Date | null; wallet: { id: bigint; deleted_at: Date | null } | null } | null;
    },
    ledgerType:
      | typeof CafeLedgerTransactionType.ORDER_CANCELLATION
      | typeof CafeLedgerTransactionType.ORDER_REFUND
      | undefined,
  ): Promise<bigint | null> {
    if (
      ledgerType === undefined ||
      order.payment_method === PaymentMethod.CASH ||
      order.total_amount === 0n
    ) {
      return null;
    }
    if (
      order.payment_method !== PaymentMethod.POINT ||
      order.cafe_account_id === null ||
      order.cafeAccount === null ||
      order.cafeAccount.deleted_at !== null ||
      order.cafeAccount.wallet === null ||
      order.cafeAccount.wallet.deleted_at !== null
    ) {
      throw new OrderUnavailableError('포인트 반환 대상 CafeAccount·Wallet이 유효하지 않습니다.');
    }
    const result = await this.ledger.postInTransaction(
      {
        walletId: order.cafeAccount.wallet.id,
        transactionType: ledgerType,
        walletDelta: order.total_amount,
        sourceType: 'CAFE_ORDER',
        sourceId: order.id,
        idempotencyKey: command.idempotencyKey,
        actorUserId: command.actorUserId,
        metadata: {
          order_id: order.id.toString(10),
          order_transition: command.action,
          order_transition_fingerprint: command.fingerprint,
        },
        occurredAt: command.occurredAt,
      },
      transaction,
    );
    return result.ledgerTransactionId;
  }

  private async reverseWeeklyFree(
    transaction: Prisma.TransactionClient,
    orderId: bigint,
    cafeAccountId: bigint | null,
    applied: Array<{ id: bigint; amount: bigint; week_start: Date }>,
  ): Promise<bigint | null> {
    const usage = applied[0];
    if (usage === undefined) return null;
    if (cafeAccountId === null || usage.amount <= 0n) {
      throw new OrderUnavailableError('WEEKLY_FREE APPLIED 보정 대상이 유효하지 않습니다.');
    }
    const reversed = await transaction.weeklyFreeUsage.create({
      data: {
        cafe_account_id: cafeAccountId,
        order_id: orderId,
        week_start: usage.week_start,
        amount: usage.amount,
        usage_type: WeeklyFreeUsageType.REVERSED,
        reverses_usage_id: usage.id,
      },
      select: { id: true },
    });
    return reversed.id;
  }

  private async requireKeeper(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
  ): Promise<void> {
    const keeper = await transaction.user.findFirst({
      where: {
        id: actorUserId,
        deleted_at: null,
        cafeAccounts: {
          some: {
            account_type: CafeAccountType.USER,
            is_keeper: true,
            deleted_at: null,
          },
        },
      },
      select: { id: true },
    });
    if (keeper === null) throw new OrderPermissionError('활성 카페지기 User가 필요합니다.');
  }

  private async findReplay(
    idempotencyKey: string,
    fingerprint: string,
    client: PrismaService | Prisma.TransactionClient,
  ): Promise<OrderTransitionResult | null> {
    const history = await client.cafeOrderStatusHistory.findUnique({
      where: { idempotency_key: idempotencyKey },
      select: {
        id: true,
        order_id: true,
        from_status: true,
        to_status: true,
        idempotency_fingerprint: true,
        order: { select: { id: true } },
      },
    });
    if (history === null) return null;
    if (history.idempotency_fingerprint !== fingerprint) {
      throw new OrderConflictError('idempotency key가 다른 상태 전이에 사용되었습니다.');
    }
    const fromStatus = this.status(history.from_status);
    const toStatus = this.status(history.to_status);
    const [ledger, reversal] = await Promise.all([
      client.cafeLedgerTransaction.findUnique({
        where: { idempotency_key: idempotencyKey },
        select: { id: true },
      }),
      toStatus === CafeOrderStatus.COMPLETED
        ? Promise.resolve(null)
        : client.weeklyFreeUsage.findFirst({
            where: {
              order_id: history.order_id,
              usage_type: WeeklyFreeUsageType.REVERSED,
              deleted_at: null,
              reverses_usage_id: { not: null },
            },
            orderBy: { id: 'desc' },
            select: { id: true },
          }),
    ]);
    return {
      orderId: history.order.id,
      statusHistoryId: history.id,
      fromStatus,
      toStatus,
      ledgerTransactionId: ledger?.id ?? null,
      weeklyFreeReversalId: reversal?.id ?? null,
      replayed: true,
    };
  }

  private normalize(input: TransitionOrderInput): NormalizedTransition {
    this.id(input.orderId, 'orderId');
    this.id(input.actorUserId, 'actorUserId');
    if (!['COMPLETE', 'CANCEL', 'REFUND'].includes(input.action)) {
      throw new OrderInputError('지원하지 않는 주문 전이입니다.');
    }
    const idempotencyKey = input.idempotencyKey.trim();
    if (idempotencyKey.length < 1 || idempotencyKey.length > 120) {
      throw new OrderInputError('idempotencyKey는 1~120자여야 합니다.');
    }
    const reason = input.reason?.trim() || null;
    if (reason !== null && reason.length > 500) {
      throw new OrderInputError('reason은 500자 이하여야 합니다.');
    }
    const occurredAt = input.occurredAt ?? new Date();
    if (Number.isNaN(occurredAt.getTime())) throw new OrderInputError('전이 시각이 유효하지 않습니다.');
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          action: input.action,
          actorUserId: input.actorUserId.toString(10),
          orderId: input.orderId.toString(10),
          reason,
        }),
        'utf8',
      )
      .digest('hex');
    return { ...input, idempotencyKey, reason, occurredAt, fingerprint };
  }

  private status(value: string | null): CafeOrderStatus {
    if (value !== null && Object.values(CafeOrderStatus).includes(value as CafeOrderStatus)) {
      return value as CafeOrderStatus;
    }
    throw new OrderUnavailableError('기존 주문 상태 이력이 유효하지 않습니다.');
  }

  private id(value: bigint, label: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new OrderInputError(`${label}가 양의 signed BIGINT가 아닙니다.`);
    }
  }

  private isPrismaError(error: unknown, code: string): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
  }
}
