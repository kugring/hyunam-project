import { createHash, randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import {
  CafeOrderStatus,
  CafeLedgerTransactionType,
  PaymentMethod,
  Prisma,
  WeeklyFreeUsageType,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  PricingQuoteService,
  type PricingQuoteItemInput,
  type PricingQuote,
} from '../catalog';
import { LedgerPostingService } from '../ledger';
import {
  OrderConcurrencyError,
  OrderConflictError,
  OrderInputError,
  OrderNotFoundError,
  OrderUnavailableError,
} from './order.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export interface CreatePointOrderInput {
  cafeAccountId: bigint;
  items: PricingQuoteItemInput[];
  idempotencyKey: string;
  reorderedFromOrderId?: bigint;
  occurredAt?: Date;
}

export interface PointOrderResult {
  orderId: bigint;
  orderNumber: string;
  status: CafeOrderStatus;
  subtotalAmount: bigint;
  discountAmount: bigint;
  totalAmount: bigint;
  ledgerTransactionId: bigint | null;
  replayed: boolean;
}

interface NormalizedPointOrder {
  cafeAccountId: bigint;
  items: PricingQuoteItemInput[];
  idempotencyKey: string;
  fingerprint: string;
  reorderedFromOrderId?: bigint;
  occurredAt: Date;
}

@Injectable()
export class PointOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingQuoteService,
    private readonly ledger: LedgerPostingService,
  ) {}

  async create(input: CreatePointOrderInput): Promise<PointOrderResult> {
    const command = this.normalize(input);
    const replay = await this.findReplay(
      command.idempotencyKey,
      command.fingerprint,
      this.prisma,
    );
    if (replay !== null) return replay;

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const transactionReplay = await this.findReplay(
            command.idempotencyKey,
            command.fingerprint,
            transaction,
          );
          if (transactionReplay !== null) return transactionReplay;

          const account = await transaction.cafeAccount.findFirst({
            where: {
              id: command.cafeAccountId,
              pin_change_required: false,
              deleted_at: null,
              wallet: { is: { deleted_at: null } },
            },
            select: { id: true, wallet: { select: { id: true } } },
          });
          if (account === null || account.wallet === null) {
            throw new OrderUnavailableError('주문 가능한 활성 CafeAccount·Wallet이 없습니다.');
          }
          await this.requireReorderSource(transaction, command);
          const quote = await this.pricing.quoteInTransaction(
            {
              paymentMethod: PaymentMethod.POINT,
              cafeAccountId: command.cafeAccountId,
              items: command.items,
            },
            transaction,
            command.occurredAt,
          );
          const order = await transaction.cafeOrder.create({
            data: {
              order_number: `PO-${randomUUID()}`,
              idempotency_key: command.idempotencyKey,
              idempotency_fingerprint: command.fingerprint,
              cafe_account_id: command.cafeAccountId,
              call_name: null,
              payment_method: PaymentMethod.POINT,
              status: CafeOrderStatus.WAITING,
              subtotal_amount: quote.subtotalAmount,
              discount_amount: quote.discountAmount,
              total_amount: quote.totalAmount,
              reordered_from_order_id: command.reorderedFromOrderId ?? null,
              completed_at: null,
              cancelled_at: null,
              refunded_at: null,
              created_by_user_id: null,
              items: {
                create: quote.lines.map((line) => ({
                  menu_id: line.menuId,
                  menu_name_snapshot: line.menuName,
                  menu_category_snapshot: line.categoryName,
                  base_unit_price_snapshot: line.baseUnitPrice,
                  quantity: line.quantity,
                  gross_amount: line.grossAmount,
                  discount_amount: line.discountAmount,
                  net_amount: line.netAmount,
                  options: {
                    create: line.options.map((option) => ({
                      option_id: option.optionId,
                      option_group_name_snapshot: option.optionGroupName,
                      option_name_snapshot: option.optionName,
                      option_unit_price_snapshot: option.additionalPrice,
                      quantity: line.quantity,
                    })),
                  },
                })),
              },
              adjustments: {
                create: quote.appliedPromotions.map((promotion) => ({
                  promotion_id: promotion.promotionId,
                  adjustment_type: promotion.promotionType,
                  promotion_name_snapshot: promotion.promotionName,
                  amount: promotion.amount,
                  metadata: {
                    combinability: promotion.conditionSummary.combinability,
                    priority: promotion.conditionSummary.priority,
                    line_discounts: promotion.lineDiscounts.map((line) => ({
                      client_line_id: line.lineId,
                      amount: line.amount.toString(10),
                    })),
                    week_start:
                      promotion.promotionType === 'WEEKLY_FREE'
                        ? quote.weekStart.toISOString().slice(0, 10)
                        : null,
                  },
                })),
              },
              statusHistory: {
                create: {
                  from_status: null,
                  to_status: CafeOrderStatus.WAITING,
                  changed_by_user_id: null,
                  reason: null,
                  occurred_at: command.occurredAt,
                },
              },
            },
            select: { id: true, order_number: true },
          });
          await this.recordWeeklyFree(transaction, command.cafeAccountId, order.id, quote);
          const ledgerResult = quote.totalAmount === 0n
            ? null
            : await this.ledger.postInTransaction(
                {
                  walletId: account.wallet.id,
                  transactionType: CafeLedgerTransactionType.ORDER_PAYMENT,
                  walletDelta: -quote.totalAmount,
                  sourceType: 'CAFE_ORDER',
                  sourceId: order.id,
                  idempotencyKey: command.idempotencyKey,
                  actorCafeAccountId: command.cafeAccountId,
                  metadata: {
                    order_id: order.id.toString(10),
                    order_command_fingerprint: command.fingerprint,
                  },
                  occurredAt: command.occurredAt,
                },
                transaction,
              );
          await transaction.outboxEvent.create({
            data: {
              aggregate_type: 'CAFE_ORDER',
              aggregate_id: order.id,
              event_type: 'CAFE_ORDER_CREATED',
              payload: {
                orderId: order.id.toString(10),
                orderNumber: order.order_number,
                status: CafeOrderStatus.WAITING,
                paymentMethod: PaymentMethod.POINT,
                totalAmount: quote.totalAmount.toString(10),
                occurredAt: command.occurredAt.toISOString(),
              },
            },
          });
          return {
            orderId: order.id,
            orderNumber: order.order_number,
            status: CafeOrderStatus.WAITING,
            subtotalAmount: quote.subtotalAmount,
            discountAmount: quote.discountAmount,
            totalAmount: quote.totalAmount,
            ledgerTransactionId: ledgerResult?.ledgerTransactionId ?? null,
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
        throw new OrderConflictError('주문 고유성 충돌이 발생했습니다.');
      }
      if (this.isPrismaError(error, 'P2034')) {
        throw new OrderConcurrencyError('주문 직렬화 경쟁이 발생했습니다.');
      }
      throw error;
    }
  }

  private async requireReorderSource(
    transaction: Prisma.TransactionClient,
    command: NormalizedPointOrder,
  ): Promise<void> {
    if (command.reorderedFromOrderId === undefined) return;
    const source = await transaction.cafeOrder.findFirst({
      where: {
        id: command.reorderedFromOrderId,
        cafe_account_id: command.cafeAccountId,
        payment_method: PaymentMethod.POINT,
        status: CafeOrderStatus.REFUNDED,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (source === null) {
      throw new OrderNotFoundError('재주문 가능한 동일 계정의 REFUNDED 주문이 없습니다.');
    }
  }

  private async recordWeeklyFree(
    transaction: Prisma.TransactionClient,
    cafeAccountId: bigint,
    orderId: bigint,
    quote: PricingQuote,
  ): Promise<void> {
    const promotions = quote.appliedPromotions.filter(
      (promotion) => promotion.promotionType === 'WEEKLY_FREE',
    );
    if (promotions.length > 1) {
      throw new OrderUnavailableError('한 주문에 WEEKLY_FREE가 둘 이상 적용되었습니다.');
    }
    const promotion = promotions[0];
    if (promotion === undefined) return;
    await transaction.weeklyFreeUsage.create({
      data: {
        cafe_account_id: cafeAccountId,
        order_id: orderId,
        week_start: quote.weekStart,
        amount: promotion.amount,
        usage_type: WeeklyFreeUsageType.APPLIED,
        reverses_usage_id: null,
      },
    });
  }

  private async findReplay(
    idempotencyKey: string,
    fingerprint: string,
    client: PrismaService | Prisma.TransactionClient,
  ): Promise<PointOrderResult | null> {
    const order = await client.cafeOrder.findUnique({
      where: { idempotency_key: idempotencyKey },
      select: {
        id: true,
        order_number: true,
        status: true,
        subtotal_amount: true,
        discount_amount: true,
        total_amount: true,
        idempotency_fingerprint: true,
      },
    });
    if (order === null) return null;
    if (order.idempotency_fingerprint !== fingerprint) {
      throw new OrderConflictError('idempotency key가 다른 주문 command에 사용되었습니다.');
    }
    const ledger = await client.cafeLedgerTransaction.findFirst({
      where: {
        source_type: 'CAFE_ORDER',
        source_id: order.id,
        transaction_type: CafeLedgerTransactionType.ORDER_PAYMENT,
        deleted_at: null,
      },
      select: { id: true },
    });
    return {
      orderId: order.id,
      orderNumber: order.order_number,
      status: order.status,
      subtotalAmount: order.subtotal_amount,
      discountAmount: order.discount_amount,
      totalAmount: order.total_amount,
      ledgerTransactionId: ledger?.id ?? null,
      replayed: true,
    };
  }

  private normalize(input: CreatePointOrderInput): NormalizedPointOrder {
    this.id(input.cafeAccountId, 'cafeAccountId');
    if (input.reorderedFromOrderId !== undefined) {
      this.id(input.reorderedFromOrderId, 'reorderedFromOrderId');
    }
    const idempotencyKey = input.idempotencyKey.trim();
    if (idempotencyKey.length < 1 || idempotencyKey.length > 120) {
      throw new OrderInputError('idempotencyKey는 1~120자여야 합니다.');
    }
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) {
      throw new OrderInputError('주문 품목은 1~100개여야 합니다.');
    }
    const lineIds = new Set<string>();
    const items = input.items.map((item) => {
      const clientLineId = item.clientLineId.trim();
      if (clientLineId.length < 1 || clientLineId.length > 100 || lineIds.has(clientLineId)) {
        throw new OrderInputError('clientLineId는 1~100자이며 중복될 수 없습니다.');
      }
      lineIds.add(clientLineId);
      this.id(item.menuId, 'menuId');
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        throw new OrderInputError('quantity는 1~99 정수여야 합니다.');
      }
      if (!Array.isArray(item.optionIds) || item.optionIds.length > 100) {
        throw new OrderInputError('optionIds는 최대 100개여야 합니다.');
      }
      const optionIds = [...item.optionIds].sort((left, right) =>
        left < right ? -1 : left > right ? 1 : 0,
      );
      for (let index = 0; index < optionIds.length; index += 1) {
        this.id(optionIds[index], 'optionId');
        if (index > 0 && optionIds[index - 1] === optionIds[index]) {
          throw new OrderInputError('같은 line의 optionId가 중복되었습니다.');
        }
      }
      return { clientLineId, menuId: item.menuId, quantity: item.quantity, optionIds };
    });
    const occurredAt = input.occurredAt ?? new Date();
    if (Number.isNaN(occurredAt.getTime())) throw new OrderInputError('주문 시각이 유효하지 않습니다.');
    const fingerprint = this.fingerprint({
      cafeAccountId: input.cafeAccountId.toString(10),
      reorderedFromOrderId: input.reorderedFromOrderId?.toString(10) ?? null,
      items: items.map((item) => ({
        clientLineId: item.clientLineId,
        menuId: item.menuId.toString(10),
        quantity: item.quantity,
        optionIds: item.optionIds.map((id) => id.toString(10)),
      })),
    });
    return {
      cafeAccountId: input.cafeAccountId,
      items,
      idempotencyKey,
      fingerprint,
      reorderedFromOrderId: input.reorderedFromOrderId,
      occurredAt,
    };
  }

  private fingerprint(value: unknown): string {
    return createHash('sha256').update(this.stableJson(value), 'utf8').digest('hex');
  }

  private stableJson(value: unknown): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map((item) => this.stableJson(item)).join(',')}]`;
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${this.stableJson(record[key])}`)
      .join(',')}}`;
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
