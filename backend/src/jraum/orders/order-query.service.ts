import { Injectable, NotFoundException } from '@nestjs/common';
import {
  CafeOrderStatus,
  CashOrderRequestStatus,
  PaymentMethod,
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

import type { PricingQuoteItemInput } from '../catalog';
import { OrderNotFoundError, OrderPermissionError } from './order.errors';

export interface OrderItemOptionView {
  option_id: string | null;
  option_group_name: string;
  option_name: string;
  option_unit_price: string;
  quantity: number;
}

export interface OrderItemView {
  id: string;
  menu_id: string | null;
  menu_name: string;
  menu_category: string | null;
  base_unit_price: string;
  quantity: number;
  gross_amount: string;
  discount_amount: string;
  net_amount: string;
  options: OrderItemOptionView[];
}

export interface OrderAdjustmentView {
  id: string;
  promotion_id: string | null;
  adjustment_type: string;
  promotion_name: string | null;
  amount: string;
  metadata: Prisma.JsonValue | null;
}

export interface OrderView {
  id: string;
  order_number: string;
  cafe_account_id: string | null;
  call_name: string | null;
  payment_method: PaymentMethod;
  status: CafeOrderStatus;
  subtotal_amount: string;
  discount_amount: string;
  total_amount: string;
  reordered_from_order_id: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  refunded_at: string | null;
  created_at: string;
  items: OrderItemView[];
  adjustments: OrderAdjustmentView[];
}

export interface CashOrderRequestView {
  id: string;
  request_number: string;
  call_name: string;
  status: CashOrderRequestStatus;
  subtotal_amount: string;
  discount_amount: string;
  total_amount: string;
  expires_at: string;
  cafe_order_id: string | null;
  created_at: string;
}

@Injectable()
export class OrderQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listOrders(input: {
    status?: CafeOrderStatus;
    paymentMethod?: PaymentMethod;
    from?: Date;
    to?: Date;
    cafeAccountId?: bigint;
    callName?: string;
    orderNumber?: string;
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<OrderView>> {
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.cafeOrder.findMany({
      where: {
        deleted_at: null,
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.paymentMethod !== undefined
          ? { payment_method: input.paymentMethod }
          : {}),
        ...(input.cafeAccountId !== undefined
          ? { cafe_account_id: input.cafeAccountId }
          : {}),
        ...(input.callName !== undefined && input.callName !== ''
          ? { call_name: { contains: input.callName } }
          : {}),
        ...(input.orderNumber !== undefined && input.orderNumber !== ''
          ? { order_number: input.orderNumber }
          : {}),
        ...(input.from !== undefined || input.to !== undefined
          ? {
              created_at: {
                ...(input.from !== undefined ? { gte: input.from } : {}),
                ...(input.to !== undefined ? { lte: input.to } : {}),
              },
            }
          : {}),
        ...(input.cursor !== undefined && input.cursor !== ''
          ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
          : {}),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: orderSelect,
    });
    return buildCursorPage(rows.map(toOrderView), limit, (item) => [item.id]);
  }

  async getOrder(orderId: bigint): Promise<OrderView> {
    const row = await this.prisma.cafeOrder.findFirst({
      where: { id: orderId, deleted_at: null },
      select: orderSelect,
    });
    if (row === null) throw new NotFoundException('주문을 찾을 수 없습니다.');
    return toOrderView(row);
  }

  async getReorderItems(
    orderId: bigint,
    cafeAccountId: bigint,
  ): Promise<PricingQuoteItemInput[]> {
    const order = await this.prisma.cafeOrder.findFirst({
      where: {
        id: orderId,
        cafe_account_id: cafeAccountId,
        payment_method: PaymentMethod.POINT,
        deleted_at: null,
      },
      select: {
        id: true,
        items: {
          where: { deleted_at: null },
          orderBy: { id: 'asc' },
          select: {
            id: true,
            menu_id: true,
            quantity: true,
            options: {
              where: { deleted_at: null },
              select: { option_id: true },
            },
          },
        },
      },
    });
    if (order === null) {
      throw new OrderNotFoundError('재주문 가능한 포인트 주문이 없습니다.');
    }
    const items: PricingQuoteItemInput[] = [];
    for (const item of order.items) {
      if (item.menu_id === null) {
        throw new OrderPermissionError('원본 메뉴가 없는 주문은 재주문할 수 없습니다.');
      }
      items.push({
        clientLineId: `reorder-${item.id.toString(10)}`,
        menuId: item.menu_id,
        quantity: item.quantity,
        optionIds: item.options
          .map((option) => option.option_id)
          .filter((id): id is bigint => id !== null),
      });
    }
    if (items.length === 0) {
      throw new OrderNotFoundError('재주문할 품목이 없습니다.');
    }
    return items;
  }

  async listCashRequests(input: {
    cursor?: string;
    limit?: unknown;
  }): Promise<CursorPage<CashOrderRequestView>> {
    const limit = normalizeLimit(input.limit);
    const rows = await this.prisma.cashOrderRequest.findMany({
      where: {
        deleted_at: null,
        status: CashOrderRequestStatus.WAITING,
        ...(input.cursor !== undefined && input.cursor !== ''
          ? { id: { lt: BigInt(decodeCursor(input.cursor, 1)[0]) } }
          : {}),
      },
      orderBy: { id: 'desc' },
      take: cursorTake(limit),
      select: cashRequestSelect,
    });
    return buildCursorPage(rows.map(toCashRequestView), limit, (item) => [item.id]);
  }

  async getCashRequest(requestId: bigint): Promise<CashOrderRequestView> {
    const row = await this.prisma.cashOrderRequest.findFirst({
      where: { id: requestId, deleted_at: null },
      select: cashRequestSelect,
    });
    if (row === null) throw new NotFoundException('현금 요청을 찾을 수 없습니다.');
    return toCashRequestView(row);
  }
}

const orderSelect = {
  id: true,
  order_number: true,
  cafe_account_id: true,
  call_name: true,
  payment_method: true,
  status: true,
  subtotal_amount: true,
  discount_amount: true,
  total_amount: true,
  reordered_from_order_id: true,
  completed_at: true,
  cancelled_at: true,
  refunded_at: true,
  created_at: true,
  items: {
    where: { deleted_at: null },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      menu_id: true,
      menu_name_snapshot: true,
      menu_category_snapshot: true,
      base_unit_price_snapshot: true,
      quantity: true,
      gross_amount: true,
      discount_amount: true,
      net_amount: true,
      options: {
        where: { deleted_at: null },
        orderBy: { id: 'asc' },
        select: {
          option_id: true,
          option_group_name_snapshot: true,
          option_name_snapshot: true,
          option_unit_price_snapshot: true,
          quantity: true,
        },
      },
    },
  },
  adjustments: {
    where: { deleted_at: null },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      promotion_id: true,
      adjustment_type: true,
      promotion_name_snapshot: true,
      amount: true,
      metadata: true,
    },
  },
} as const;

const cashRequestSelect = {
  id: true,
  request_number: true,
  call_name: true,
  status: true,
  subtotal_amount: true,
  discount_amount: true,
  total_amount: true,
  expires_at: true,
  cafe_order_id: true,
  created_at: true,
} as const;

type OrderRow = Prisma.CafeOrderGetPayload<{ select: typeof orderSelect }>;
type CashRequestRow = Prisma.CashOrderRequestGetPayload<{
  select: typeof cashRequestSelect;
}>;

function toOrderView(row: OrderRow): OrderView {
  return {
    id: row.id.toString(10),
    order_number: row.order_number,
    cafe_account_id: row.cafe_account_id?.toString(10) ?? null,
    call_name: row.call_name,
    payment_method: row.payment_method,
    status: row.status,
    subtotal_amount: row.subtotal_amount.toString(10),
    discount_amount: row.discount_amount.toString(10),
    total_amount: row.total_amount.toString(10),
    reordered_from_order_id: row.reordered_from_order_id?.toString(10) ?? null,
    completed_at: row.completed_at?.toISOString() ?? null,
    cancelled_at: row.cancelled_at?.toISOString() ?? null,
    refunded_at: row.refunded_at?.toISOString() ?? null,
    created_at: row.created_at.toISOString(),
    items: row.items.map((item) => ({
      id: item.id.toString(10),
      menu_id: item.menu_id?.toString(10) ?? null,
      menu_name: item.menu_name_snapshot,
      menu_category: item.menu_category_snapshot,
      base_unit_price: item.base_unit_price_snapshot.toString(10),
      quantity: item.quantity,
      gross_amount: item.gross_amount.toString(10),
      discount_amount: item.discount_amount.toString(10),
      net_amount: item.net_amount.toString(10),
      options: item.options.map((option) => ({
        option_id: option.option_id?.toString(10) ?? null,
        option_group_name: option.option_group_name_snapshot,
        option_name: option.option_name_snapshot,
        option_unit_price: option.option_unit_price_snapshot.toString(10),
        quantity: option.quantity,
      })),
    })),
    adjustments: row.adjustments.map((adjustment) => ({
      id: adjustment.id.toString(10),
      promotion_id: adjustment.promotion_id?.toString(10) ?? null,
      adjustment_type: adjustment.adjustment_type,
      promotion_name: adjustment.promotion_name_snapshot,
      amount: adjustment.amount.toString(10),
      metadata: adjustment.metadata,
    })),
  };
}

function toCashRequestView(row: CashRequestRow): CashOrderRequestView {
  return {
    id: row.id.toString(10),
    request_number: row.request_number,
    call_name: row.call_name,
    status: row.status,
    subtotal_amount: row.subtotal_amount.toString(10),
    discount_amount: row.discount_amount.toString(10),
    total_amount: row.total_amount.toString(10),
    expires_at: row.expires_at.toISOString(),
    cafe_order_id: row.cafe_order_id?.toString(10) ?? null,
    created_at: row.created_at.toISOString(),
  };
}
