import { createHash, randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import {
  CafeAccountType,
  CafeOrderStatus,
  CashOrderRequestStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import { z } from 'zod';

import { PrismaService } from '@/common/database';

import {
  CatalogError,
  PricingQuoteService,
  type PricingQuoteItemInput,
  type PricingQuote,
} from '../catalog';
import {
  OrderConflictError,
  OrderInputError,
  OrderPermissionError,
  OrderUnavailableError,
} from './order.errors';

const FIVE_MINUTES_MS = 5 * 60 * 1_000;
const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

const idStringSchema = z.string().regex(/^[1-9]\d{0,18}$/);
const moneyStringSchema = z.string().regex(/^(0|[1-9]\d{0,18})$/);
const jsonValueSchema: z.ZodType<Prisma.JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ]),
);
const selectionSchema = z
  .object({
    client_line_id: z.string().trim().min(1).max(120),
    menu_id: idStringSchema,
    quantity: z.number().int().min(1).max(99),
    option_ids: z.array(idStringSchema).max(100),
  })
  .strict();
const optionSnapshotSchema = z
  .object({
    option_id: idStringSchema,
    group_name: z.string().min(1).max(255),
    option_name: z.string().min(1).max(255),
    additional_price: moneyStringSchema,
  })
  .strict();
const quoteLineSchema = z
  .object({
    client_line_id: z.string().trim().min(1).max(120),
    menu_id: idStringSchema,
    menu_name: z.string().min(1).max(255),
    category_name: z.string().min(1).max(255),
    base_unit_price: moneyStringSchema,
    quantity: z.number().int().min(1).max(99),
    gross_amount: moneyStringSchema,
    discount_amount: moneyStringSchema,
    net_amount: moneyStringSchema,
    options: z.array(optionSnapshotSchema).max(100),
  })
  .strict();
const adjustmentSnapshotSchema = z
  .object({
    promotion_id: idStringSchema,
    type: z.string().min(1).max(80),
    name: z.string().min(1).max(255),
    amount: moneyStringSchema,
    metadata: jsonValueSchema,
  })
  .strict();
const cashSnapshotSchema = z
  .object({
    schema_version: z.literal(1),
    selections: z.array(selectionSchema).min(1).max(100),
    quote: z
      .object({
        lines: z.array(quoteLineSchema).min(1).max(100),
        adjustments: z.array(adjustmentSnapshotSchema).max(100),
        subtotal_amount: moneyStringSchema,
        discount_amount: moneyStringSchema,
        total_amount: moneyStringSchema,
      })
      .strict(),
  })
  .strict();

type CashSnapshot = z.infer<typeof cashSnapshotSchema>;

export interface CreateCashRequestInput {
  callName: string;
  items: PricingQuoteItemInput[];
  idempotencyKey: string;
  occurredAt?: Date;
}

export interface ResolveCashRequestInput {
  requestId: bigint;
  action: 'CONFIRM' | 'CANCEL';
  idempotencyKey: string;
  actorUserId?: bigint;
}

export interface CashRequestResult {
  requestId: bigint;
  requestNumber: string;
  status: CashOrderRequestStatus;
  expiresAt: Date;
  cafeOrderId: bigint | null;
  replayed: boolean;
}

@Injectable()
export class CashOrderRequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingQuoteService,
  ) {}

  async create(input: CreateCashRequestInput): Promise<CashRequestResult> {
    const callName = this.text(input.callName, 100, 'callName');
    const key = this.key(input.idempotencyKey);
    const at = this.date(input.occurredAt);
    const fingerprint = this.hash({ callName, items: this.canonicalItems(input.items) });
    const replay = await this.findCreateReplay(key, fingerprint, this.prisma);
    if (replay !== null) return replay;
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const existing = await this.findCreateReplay(key, fingerprint, transaction);
          if (existing !== null) return existing;
          const quote = await this.pricing.quoteInTransaction(
            { paymentMethod: PaymentMethod.CASH, items: input.items },
            transaction,
            at,
          );
          const request = await transaction.cashOrderRequest.create({
            data: {
              request_number: `CR-${randomUUID()}`,
              call_name: callName,
              status: CashOrderRequestStatus.WAITING,
              cart_snapshot: this.snapshot(input.items, quote) as unknown as Prisma.InputJsonValue,
              subtotal_amount: quote.subtotalAmount,
              discount_amount: quote.discountAmount,
              total_amount: quote.totalAmount,
              idempotency_key: key,
              idempotency_fingerprint: fingerprint,
              resolution_idempotency_key: null,
              resolution_idempotency_fingerprint: null,
              expires_at: new Date(at.getTime() + FIVE_MINUTES_MS),
              confirmed_by_user_id: null,
              confirmed_at: null,
              cafe_order_id: null,
            },
            select: { id: true, request_number: true, expires_at: true },
          });
          await transaction.outboxEvent.create({
            data: {
              aggregate_type: 'CASH_ORDER_REQUEST',
              aggregate_id: request.id,
              event_type: 'CASH_ORDER_REQUEST_CREATED',
              payload: {
                requestId: request.id.toString(),
                requestNumber: request.request_number,
                expiresAt: request.expires_at.toISOString(),
              },
            },
          });
          return {
            requestId: request.id,
            requestNumber: request.request_number,
            status: CashOrderRequestStatus.WAITING,
            expiresAt: request.expires_at,
            cafeOrderId: null,
            replayed: false,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      return this.handleCreateError(error, key, fingerprint);
    }
  }

  async resolve(input: ResolveCashRequestInput): Promise<CashRequestResult> {
    this.id(input.requestId, 'requestId');
    if (!['CONFIRM', 'CANCEL'].includes(input.action))
      throw new OrderInputError('지원하지 않는 현금 요청 전이입니다.');
    if (input.action === 'CONFIRM' && input.actorUserId === undefined)
      throw new OrderPermissionError('수납 확인 keeper가 필요합니다.');
    if (input.actorUserId !== undefined) this.id(input.actorUserId, 'actorUserId');
    const key = this.key(input.idempotencyKey);
    const fingerprint = this.hash({
      action: input.action,
      requestId: input.requestId.toString(),
      actorUserId: input.actorUserId?.toString() ?? null,
    });
    const replay = await this.findResolutionReplay(key, fingerprint, this.prisma);
    if (replay !== null) return replay;
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const existing = await this.findResolutionReplay(key, fingerprint, transaction);
          if (existing !== null) return existing;
          if (input.actorUserId !== undefined)
            await this.requireKeeper(transaction, input.actorUserId);
          const request = await transaction.cashOrderRequest.findFirst({
            where: {
              id: input.requestId,
              status: CashOrderRequestStatus.WAITING,
              deleted_at: null,
            },
            select: {
              id: true,
              request_number: true,
              call_name: true,
              cart_snapshot: true,
              subtotal_amount: true,
              discount_amount: true,
              total_amount: true,
              expires_at: true,
            },
          });
          if (request === null) throw new OrderConflictError('활성 WAITING 현금 요청이 없습니다.');
          const now = await this.databaseNow(transaction);
          if (input.action === 'CANCEL' || now >= request.expires_at) {
            const status =
              input.action === 'CANCEL'
                ? CashOrderRequestStatus.CANCELLED
                : CashOrderRequestStatus.EXPIRED;
            await this.finishRequest(
              transaction,
              request,
              status,
              key,
              fingerprint,
              input.actorUserId,
              now,
              null,
            );
            return {
              requestId: request.id,
              requestNumber: request.request_number,
              status,
              expiresAt: request.expires_at,
              cafeOrderId: null,
              replayed: false,
            };
          }
          const snapshot = this.parseSnapshot(request.cart_snapshot, request);
          try {
            await this.pricing.quoteInTransaction(
              { paymentMethod: PaymentMethod.CASH, items: this.snapshotItems(snapshot) },
              transaction,
              now,
            );
          } catch (error) {
            if (!(error instanceof CatalogError)) throw error;
            await this.finishRequest(
              transaction,
              request,
              CashOrderRequestStatus.CANCELLED,
              key,
              fingerprint,
              input.actorUserId,
              now,
              null,
            );
            return {
              requestId: request.id,
              requestNumber: request.request_number,
              status: CashOrderRequestStatus.CANCELLED,
              expiresAt: request.expires_at,
              cafeOrderId: null,
              replayed: false,
            };
          }
          const order = await transaction.cafeOrder.create({
            data: this.orderData(
              request,
              snapshot,
              key,
              fingerprint,
              now,
              input.actorUserId as bigint,
            ),
            select: { id: true },
          });
          await this.finishRequest(
            transaction,
            request,
            CashOrderRequestStatus.CONFIRMED,
            key,
            fingerprint,
            input.actorUserId,
            now,
            order.id,
          );
          await transaction.outboxEvent.create({
            data: {
              aggregate_type: 'CAFE_ORDER',
              aggregate_id: order.id,
              event_type: 'CAFE_ORDER_CREATED',
              payload: {
                orderId: order.id.toString(),
                status: CafeOrderStatus.WAITING,
                paymentMethod: PaymentMethod.CASH,
                totalAmount: request.total_amount.toString(),
                occurredAt: now.toISOString(),
              },
            },
          });
          return {
            requestId: request.id,
            requestNumber: request.request_number,
            status: CashOrderRequestStatus.CONFIRMED,
            expiresAt: request.expires_at,
            cafeOrderId: order.id,
            replayed: false,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (this.isPrisma(error, 'P2002')) {
        const committed = await this.findResolutionReplay(key, fingerprint, this.prisma);
        if (committed !== null) return committed;
        throw new OrderConflictError('현금 요청 해결 고유성 충돌입니다.');
      }
      if (this.isPrisma(error, 'P2034'))
        throw new OrderConflictError('현금 요청 직렬화 경쟁입니다.');
      throw error;
    }
  }

  async expireWaiting(limit = 100): Promise<number> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
      throw new OrderInputError('만료 처리 개수는 1~500이어야 합니다.');
    }

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const now = await this.databaseNow(transaction);
          const requests = await transaction.cashOrderRequest.findMany({
            where: {
              status: CashOrderRequestStatus.WAITING,
              expires_at: { lte: now },
              deleted_at: null,
            },
            orderBy: [{ expires_at: 'asc' }, { id: 'asc' }],
            take: limit,
            select: { id: true, request_number: true, expires_at: true },
          });
          for (const request of requests) {
            const key = 'cash-expire:' + request.id + ':' + request.expires_at.getTime();
            const fingerprint = this.hash({
              action: 'EXPIRE',
              requestId: request.id.toString(),
              expiresAt: request.expires_at.toISOString(),
            });
            await this.finishRequest(
              transaction,
              request,
              CashOrderRequestStatus.EXPIRED,
              key,
              fingerprint,
              undefined,
              now,
              null,
            );
          }
          return requests.length;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof OrderConflictError) throw error;
      if (this.isPrisma(error, 'P2002') || this.isPrisma(error, 'P2034')) {
        throw new OrderConflictError('현금 요청 만료 worker 경쟁입니다.');
      }
      throw error;
    }
  }

  private async finishRequest(
    transaction: Prisma.TransactionClient,
    request: { id: bigint; request_number: string; expires_at: Date },
    status: CashOrderRequestStatus,
    key: string,
    fingerprint: string,
    actor: bigint | undefined,
    now: Date,
    orderId: bigint | null,
  ) {
    const updated = await transaction.cashOrderRequest.updateMany({
      where: { id: request.id, status: CashOrderRequestStatus.WAITING, deleted_at: null },
      data: {
        status,
        resolution_idempotency_key: key,
        resolution_idempotency_fingerprint: fingerprint,
        confirmed_by_user_id: status === CashOrderRequestStatus.CONFIRMED ? actor : null,
        confirmed_at: status === CashOrderRequestStatus.CONFIRMED ? now : null,
        cafe_order_id: orderId,
      },
    });
    if (updated.count !== 1) throw new OrderConflictError('현금 요청 상태 CAS 경쟁입니다.');
    await Promise.all([
      actor === undefined
        ? Promise.resolve(null)
        : transaction.auditLog.create({
            data: {
              actor_user_id: actor,
              action: `CASH_ORDER_REQUEST_${status}`,
              target_type: 'CASH_ORDER_REQUEST',
              target_id: request.id,
              occurred_at: now,
            },
          }),
      transaction.outboxEvent.create({
        data: {
          aggregate_type: 'CASH_ORDER_REQUEST',
          aggregate_id: request.id,
          event_type: 'CASH_ORDER_REQUEST_STATUS_CHANGED',
          payload: {
            requestId: request.id.toString(),
            status,
            cafeOrderId: orderId?.toString() ?? null,
            occurredAt: now.toISOString(),
          },
        },
      }),
    ]);
  }

  private snapshot(items: PricingQuoteItemInput[], quote: PricingQuote): CashSnapshot {
    return {
      schema_version: 1,
      selections: items.map((x) => ({
        client_line_id: x.clientLineId.trim(),
        menu_id: x.menuId.toString(),
        quantity: x.quantity,
        option_ids: x.optionIds.map(String),
      })),
      quote: {
        lines: quote.lines.map((x) => ({
          client_line_id: x.clientLineId,
          menu_id: x.menuId.toString(),
          menu_name: x.menuName,
          category_name: x.categoryName,
          base_unit_price: x.baseUnitPrice.toString(),
          quantity: x.quantity,
          gross_amount: x.grossAmount.toString(),
          discount_amount: x.discountAmount.toString(),
          net_amount: x.netAmount.toString(),
          options: x.options.map((o) => ({
            option_id: o.optionId.toString(),
            group_name: o.optionGroupName,
            option_name: o.optionName,
            additional_price: o.additionalPrice.toString(),
          })),
        })),
        adjustments: quote.appliedPromotions.map((p) => ({
          promotion_id: p.promotionId.toString(),
          type: p.promotionType,
          name: p.promotionName,
          amount: p.amount.toString(),
          metadata: {
            combinability: p.conditionSummary.combinability,
            priority: p.conditionSummary.priority,
          },
        })),
        subtotal_amount: quote.subtotalAmount.toString(),
        discount_amount: quote.discountAmount.toString(),
        total_amount: quote.totalAmount.toString(),
      },
    };
  }
  private parseSnapshot(
    value: Prisma.JsonValue,
    request: { subtotal_amount: bigint; discount_amount: bigint; total_amount: bigint },
  ): CashSnapshot {
    const result = cashSnapshotSchema.safeParse(value);
    if (!result.success) {
      throw new OrderUnavailableError('현금 snapshot 스키마가 유효하지 않습니다.');
    }

    try {
      this.assertSnapshotInvariants(result.data, request);
      return result.data;
    } catch (error) {
      if (error instanceof OrderUnavailableError) throw error;
      throw new OrderUnavailableError('현금 snapshot 합계가 유효하지 않습니다.');
    }
  }

  private assertSnapshotInvariants(
    snapshot: CashSnapshot,
    request: { subtotal_amount: bigint; discount_amount: bigint; total_amount: bigint },
  ) {
    const lines = new Map(snapshot.quote.lines.map((line) => [line.client_line_id, line]));
    if (
      lines.size !== snapshot.quote.lines.length ||
      snapshot.selections.length !== snapshot.quote.lines.length
    ) {
      throw new OrderUnavailableError('현금 snapshot 품목 대응이 유효하지 않습니다.');
    }

    const selectedLines = new Set<string>();
    let subtotal = 0n;
    let discount = 0n;
    let total = 0n;
    for (const selection of snapshot.selections) {
      if (selectedLines.has(selection.client_line_id)) {
        throw new OrderUnavailableError('현금 snapshot 품목 식별자가 중복됩니다.');
      }
      selectedLines.add(selection.client_line_id);
      this.snapshotId(selection.menu_id);
      selection.option_ids.forEach((optionId) => this.snapshotId(optionId));
      const line = lines.get(selection.client_line_id);
      if (
        line === undefined ||
        line.menu_id !== selection.menu_id ||
        line.quantity !== selection.quantity ||
        !this.sameUniqueIds(
          selection.option_ids,
          line.options.map((option) => option.option_id),
        )
      ) {
        throw new OrderUnavailableError('현금 snapshot 선택과 견적이 일치하지 않습니다.');
      }

      const basePrice = this.snapshotMoney(line.base_unit_price);
      const optionPrice = line.options.reduce(
        (sum, option) => sum + this.snapshotMoney(option.additional_price),
        0n,
      );
      const gross = this.snapshotMoney(line.gross_amount);
      const lineDiscount = this.snapshotMoney(line.discount_amount);
      const net = this.snapshotMoney(line.net_amount);
      if (
        gross !== (basePrice + optionPrice) * BigInt(line.quantity) ||
        lineDiscount > gross ||
        net !== gross - lineDiscount
      ) {
        throw new OrderUnavailableError('현금 snapshot 품목 합계가 유효하지 않습니다.');
      }
      subtotal += gross;
      discount += lineDiscount;
      total += net;
    }

    const adjustmentIds = new Set<string>();
    let adjustmentTotal = 0n;
    for (const adjustment of snapshot.quote.adjustments) {
      if (adjustmentIds.has(adjustment.promotion_id)) {
        throw new OrderUnavailableError('현금 snapshot 프로모션이 중복됩니다.');
      }
      adjustmentIds.add(adjustment.promotion_id);
      this.snapshotId(adjustment.promotion_id);
      adjustmentTotal += this.snapshotMoney(adjustment.amount);
    }

    const snapshotSubtotal = this.snapshotMoney(snapshot.quote.subtotal_amount);
    const snapshotDiscount = this.snapshotMoney(snapshot.quote.discount_amount);
    const snapshotTotal = this.snapshotMoney(snapshot.quote.total_amount);
    if (
      subtotal !== snapshotSubtotal ||
      discount !== snapshotDiscount ||
      total !== snapshotTotal ||
      adjustmentTotal !== snapshotDiscount ||
      snapshotSubtotal !== snapshotDiscount + snapshotTotal ||
      snapshotSubtotal !== request.subtotal_amount ||
      snapshotDiscount !== request.discount_amount ||
      snapshotTotal !== request.total_amount
    ) {
      throw new OrderUnavailableError('현금 snapshot cart 합계가 유효하지 않습니다.');
    }
  }

  private snapshotId(value: string) {
    const id = BigInt(value);
    if (id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new OrderUnavailableError('현금 snapshot ID 범위가 유효하지 않습니다.');
    }
    return id;
  }

  private snapshotMoney(value: string) {
    const amount = BigInt(value);
    if (amount < 0n || amount > MYSQL_SIGNED_BIGINT_MAX) {
      throw new OrderUnavailableError('현금 snapshot 금액 범위가 유효하지 않습니다.');
    }
    return amount;
  }

  private sameUniqueIds(left: string[], right: string[]) {
    if (new Set(left).size !== left.length || new Set(right).size !== right.length) return false;
    return [...left].sort().join(',') === [...right].sort().join(',');
  }
  private snapshotItems(s: CashSnapshot): PricingQuoteItemInput[] {
    return s.selections.map((x) => ({
      clientLineId: x.client_line_id,
      menuId: BigInt(x.menu_id),
      quantity: x.quantity,
      optionIds: x.option_ids.map(BigInt),
    }));
  }
  private orderData(
    request: {
      call_name: string;
      subtotal_amount: bigint;
      discount_amount: bigint;
      total_amount: bigint;
    },
    snapshot: CashSnapshot,
    key: string,
    fingerprint: string,
    now: Date,
    actorUserId: bigint,
  ): Prisma.CafeOrderCreateInput {
    return {
      order_number: `CO-${randomUUID()}`,
      idempotency_key: key,
      idempotency_fingerprint: fingerprint,
      call_name: request.call_name,
      payment_method: PaymentMethod.CASH,
      status: CafeOrderStatus.WAITING,
      subtotal_amount: request.subtotal_amount,
      discount_amount: request.discount_amount,
      total_amount: request.total_amount,
      completed_at: null,
      cancelled_at: null,
      refunded_at: null,
      createdBy: { connect: { id: actorUserId } },
      items: {
        create: snapshot.quote.lines.map((line) => ({
          menu_id: BigInt(line.menu_id),
          menu_name_snapshot: line.menu_name,
          menu_category_snapshot: line.category_name,
          base_unit_price_snapshot: BigInt(line.base_unit_price),
          quantity: line.quantity,
          gross_amount: BigInt(line.gross_amount),
          discount_amount: BigInt(line.discount_amount),
          net_amount: BigInt(line.net_amount),
          options: {
            create: line.options.map((option) => ({
              option_id: BigInt(option.option_id),
              option_group_name_snapshot: option.group_name,
              option_name_snapshot: option.option_name,
              option_unit_price_snapshot: BigInt(option.additional_price),
              quantity: line.quantity,
            })),
          },
        })),
      },
      adjustments: {
        create: snapshot.quote.adjustments.map((adjustment) => ({
          promotion_id: BigInt(adjustment.promotion_id),
          adjustment_type: adjustment.type,
          promotion_name_snapshot: adjustment.name,
          amount: BigInt(adjustment.amount),
          metadata: adjustment.metadata as Prisma.InputJsonValue,
        })),
      },
      statusHistory: {
        create: {
          from_status: null,
          to_status: CafeOrderStatus.WAITING,
          idempotency_key: null,
          idempotency_fingerprint: null,
          changed_by_user_id: actorUserId,
          reason: '현금 수납 확인',
          occurred_at: now,
        },
      },
    };
  }
  private canonicalItems(items: PricingQuoteItemInput[]) {
    return items.map((x) => ({
      line: x.clientLineId.trim(),
      menu: x.menuId.toString(),
      quantity: x.quantity,
      options: x.optionIds.map(String).sort(),
    }));
  }
  private async databaseNow(t: Prisma.TransactionClient) {
    const rows = await t.$queryRaw<Array<{ current_time: Date }>>(
      Prisma.sql`SELECT CURRENT_TIMESTAMP(3) AS current_time`,
    );
    const now = rows[0]?.current_time;
    if (!(now instanceof Date) || Number.isNaN(now.getTime()))
      throw new OrderUnavailableError('DB 현재 시각을 확인할 수 없습니다.');
    return now;
  }
  private async requireKeeper(t: Prisma.TransactionClient, id: bigint) {
    const user = await t.user.findFirst({
      where: {
        id,
        deleted_at: null,
        cafeAccounts: {
          some: { account_type: CafeAccountType.USER, is_keeper: true, deleted_at: null },
        },
      },
      select: { id: true },
    });
    if (user === null) throw new OrderPermissionError('활성 keeper User가 필요합니다.');
  }
  private async findCreateReplay(
    key: string,
    fp: string,
    c: PrismaService | Prisma.TransactionClient,
  ) {
    const r = await c.cashOrderRequest.findUnique({
      where: { idempotency_key: key },
      select: {
        id: true,
        request_number: true,
        status: true,
        expires_at: true,
        cafe_order_id: true,
        idempotency_fingerprint: true,
      },
    });
    if (r === null) return null;
    if (r.idempotency_fingerprint !== fp)
      throw new OrderConflictError('생성 idempotency key 충돌입니다.');
    return {
      requestId: r.id,
      requestNumber: r.request_number,
      status: r.status,
      expiresAt: r.expires_at,
      cafeOrderId: r.cafe_order_id,
      replayed: true,
    };
  }
  private async findResolutionReplay(
    key: string,
    fp: string,
    c: PrismaService | Prisma.TransactionClient,
  ) {
    const r = await c.cashOrderRequest.findUnique({
      where: { resolution_idempotency_key: key },
      select: {
        id: true,
        request_number: true,
        status: true,
        expires_at: true,
        cafe_order_id: true,
        resolution_idempotency_fingerprint: true,
      },
    });
    if (r === null) return null;
    if (r.resolution_idempotency_fingerprint !== fp)
      throw new OrderConflictError('해결 idempotency key 충돌입니다.');
    return {
      requestId: r.id,
      requestNumber: r.request_number,
      status: r.status,
      expiresAt: r.expires_at,
      cafeOrderId: r.cafe_order_id,
      replayed: true,
    };
  }
  private async handleCreateError(e: unknown, k: string, f: string): Promise<CashRequestResult> {
    if (this.isPrisma(e, 'P2002')) {
      const r = await this.findCreateReplay(k, f, this.prisma);
      if (r !== null) return r;
      throw new OrderConflictError('현금 요청 생성 고유성 충돌입니다.');
    }
    if (this.isPrisma(e, 'P2034'))
      throw new OrderConflictError('현금 요청 생성 직렬화 경쟁입니다.');
    throw e;
  }
  private key(v: string) {
    return this.text(v, 120, 'idempotencyKey');
  }
  private text(v: string, max: number, label: string) {
    const x = v.trim();
    if (!x || x.length > max) throw new OrderInputError(`${label} 길이가 유효하지 않습니다.`);
    return x;
  }
  private date(v?: Date) {
    const d = v ?? new Date();
    if (Number.isNaN(d.getTime())) throw new OrderInputError('시각이 유효하지 않습니다.');
    return d;
  }
  private id(v: bigint, l: string) {
    if (v <= 0n || v > MYSQL_SIGNED_BIGINT_MAX)
      throw new OrderInputError(`${l}가 유효하지 않습니다.`);
  }
  private hash(v: unknown) {
    return createHash('sha256').update(JSON.stringify(v)).digest('hex');
  }
  private isPrisma(e: unknown, code: string) {
    return typeof e === 'object' && e !== null && 'code' in e && e.code === code;
  }
}
