import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';

import {
  ACCESS_TOKEN_SECURITY_SCHEME,
  IDEMPOTENCY_KEY_HEADER,
  IdempotencyKey,
  parseIdString,
} from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import {
  CafeKeeperGuard,
  CafePinGuard,
  CurrentPinSession,
  RequirePinSession,
  type PinSessionPrincipal,
} from '../accounts';
import {
  PricingQuoteResponseDto,
} from '../catalog/dto/promotions.dto';
import { PricingQuoteService, type PricingQuote } from '../catalog';
import { CafeOrderReadGuard } from './cafe-order-read.guard';
import {
  CreatePointOrderBodyDto,
  ListOrdersQueryDto,
  OrderDto,
  OrderIdParamDto,
  OrderListResponseDto,
  OrderTransitionBodyDto,
  OrderTransitionResultDto,
  PointOrderResultDto,
} from './dto/orders.dto';
import { OrderLifecycleService } from './order-lifecycle.service';
import { OrderQueryService } from './order-query.service';
import { PointOrderService, type PointOrderResult } from './point-order.service';

@ApiTags('jraum-orders')
@Controller('jraum/orders')
export class OrdersController {
  constructor(
    private readonly orderQueryService: OrderQueryService,
    private readonly pointOrderService: PointOrderService,
    private readonly orderLifecycleService: OrderLifecycleService,
    private readonly pricingQuoteService: PricingQuoteService,
  ) {}

  @Post('point')
  @HttpCode(200)
  @UseGuards(CafePinGuard)
  @RequirePinSession('point_order')
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: 'PIN 로그인 계정의 포인트 주문' })
  @ApiOkResponse({ type: PointOrderResultDto })
  async createPointOrder(
    @CurrentPinSession() pinSession: PinSessionPrincipal,
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: CreatePointOrderBodyDto,
  ): Promise<PointOrderResultDto> {
    const result = await this.pointOrderService.create({
      cafeAccountId: pinSession.cafeAccountId,
      idempotencyKey,
      items: body.items.map(toQuoteItem),
      reorderedFromOrderId:
        body.reordered_from_order_id === undefined || body.reordered_from_order_id === null
          ? undefined
          : parseIdString(body.reordered_from_order_id, 'reordered_from_order_id'),
    });
    return toPointOrderResult(result);
  }

  @Get()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '주문 목록·필터' })
  @ApiOkResponse({ type: OrderListResponseDto })
  list(@Query() query: ListOrdersQueryDto): Promise<OrderListResponseDto> {
    return this.orderQueryService.listOrders({
      status: query.status,
      paymentMethod: query.payment_method,
      from: parseOptionalDate(query.from, 'from'),
      to: parseOptionalDate(query.to, 'to'),
      cafeAccountId:
        query.cafe_account_id === undefined
          ? undefined
          : parseIdString(query.cafe_account_id, 'cafe_account_id'),
      callName: query.call_name,
      orderNumber: query.order_number,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id')
  @UseGuards(CafeOrderReadGuard)
  @ApiOperation({ summary: '주문 상세·스냅샷' })
  @ApiOkResponse({ type: OrderDto })
  get(@Param() params: OrderIdParamDto): Promise<OrderDto> {
    return this.orderQueryService.getOrder(parseIdString(params.id, 'id'));
  }

  @Post(':id/complete')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: 'WAITING → COMPLETED' })
  @ApiOkResponse({ type: OrderTransitionResultDto })
  async complete(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OrderIdParamDto,
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: OrderTransitionBodyDto,
  ): Promise<OrderTransitionResultDto> {
    const result = await this.orderLifecycleService.transition({
      orderId: parseIdString(params.id, 'id'),
      actorUserId: principal.userId,
      action: 'COMPLETE',
      idempotencyKey,
      reason: body.reason,
    });
    return toTransitionResult(result);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: 'WAITING → CANCELLED' })
  @ApiOkResponse({ type: OrderTransitionResultDto })
  async cancel(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OrderIdParamDto,
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: OrderTransitionBodyDto,
  ): Promise<OrderTransitionResultDto> {
    const result = await this.orderLifecycleService.transition({
      orderId: parseIdString(params.id, 'id'),
      actorUserId: principal.userId,
      action: 'CANCEL',
      idempotencyKey,
      reason: body.reason,
    });
    return toTransitionResult(result);
  }

  @Post(':id/refund')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: 'COMPLETED → REFUNDED' })
  @ApiOkResponse({ type: OrderTransitionResultDto })
  async refund(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OrderIdParamDto,
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: OrderTransitionBodyDto,
  ): Promise<OrderTransitionResultDto> {
    const result = await this.orderLifecycleService.transition({
      orderId: parseIdString(params.id, 'id'),
      actorUserId: principal.userId,
      action: 'REFUND',
      idempotencyKey,
      reason: body.reason,
    });
    return toTransitionResult(result);
  }

  @Post(':id/reorder-quote')
  @HttpCode(200)
  @UseGuards(CafePinGuard)
  @RequirePinSession('point_order')
  @ApiOperation({ summary: '현재 기준 재주문 견적' })
  @ApiOkResponse({ type: PricingQuoteResponseDto })
  async reorderQuote(
    @CurrentPinSession() pinSession: PinSessionPrincipal,
    @Param() params: OrderIdParamDto,
  ): Promise<PricingQuoteResponseDto> {
    const items = await this.orderQueryService.getReorderItems(
      parseIdString(params.id, 'id'),
      pinSession.cafeAccountId,
    );
    const quote = await this.pricingQuoteService.quote({
      paymentMethod: PaymentMethod.POINT,
      cafeAccountId: pinSession.cafeAccountId,
      items,
    });
    return toQuoteResponse(quote);
  }

  @Post(':id/reorder')
  @HttpCode(200)
  @UseGuards(CafePinGuard)
  @RequirePinSession('point_order')
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '현재 기준 새 주문 생성' })
  @ApiOkResponse({ type: PointOrderResultDto })
  async reorder(
    @CurrentPinSession() pinSession: PinSessionPrincipal,
    @Param() params: OrderIdParamDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<PointOrderResultDto> {
    const orderId = parseIdString(params.id, 'id');
    const items = await this.orderQueryService.getReorderItems(
      orderId,
      pinSession.cafeAccountId,
    );
    const result = await this.pointOrderService.create({
      cafeAccountId: pinSession.cafeAccountId,
      idempotencyKey,
      items,
      reorderedFromOrderId: orderId,
    });
    return toPointOrderResult(result);
  }
}

function toQuoteItem(item: {
  client_line_key: string;
  menu_id: string;
  quantity: number;
  option_ids: string[];
}) {
  return {
    clientLineId: item.client_line_key,
    menuId: parseIdString(item.menu_id, 'menu_id'),
    quantity: item.quantity,
    optionIds: item.option_ids.map((id) => parseIdString(id, 'option_ids')),
  };
}

function toPointOrderResult(result: PointOrderResult): PointOrderResultDto {
  return {
    order_id: result.orderId.toString(10),
    order_number: result.orderNumber,
    status: result.status,
    subtotal_amount: result.subtotalAmount.toString(10),
    discount_amount: result.discountAmount.toString(10),
    total_amount: result.totalAmount.toString(10),
    ledger_transaction_id: result.ledgerTransactionId?.toString(10) ?? null,
    replayed: result.replayed,
  };
}

function toTransitionResult(result: {
  orderId: bigint;
  statusHistoryId: bigint;
  fromStatus: OrderTransitionResultDto['from_status'];
  toStatus: OrderTransitionResultDto['to_status'];
  ledgerTransactionId: bigint | null;
  weeklyFreeReversalId: bigint | null;
  replayed: boolean;
}): OrderTransitionResultDto {
  return {
    order_id: result.orderId.toString(10),
    status_history_id: result.statusHistoryId.toString(10),
    from_status: result.fromStatus,
    to_status: result.toStatus,
    ledger_transaction_id: result.ledgerTransactionId?.toString(10) ?? null,
    weekly_free_reversal_id: result.weeklyFreeReversalId?.toString(10) ?? null,
    replayed: result.replayed,
  };
}

function toQuoteResponse(quote: PricingQuote): PricingQuoteResponseDto {
  return {
    quoted_at: quote.quotedAt.toISOString(),
    week_start: quote.weekStart.toISOString(),
    payment_method: quote.paymentMethod,
    cafe_account_id: quote.cafeAccountId?.toString() ?? null,
    lines: quote.lines.map((line) => ({
      client_line_key: line.clientLineId,
      menu_id: line.menuId.toString(),
      menu_name: line.menuName,
      category_id: line.categoryId.toString(),
      category_name: line.categoryName,
      base_unit_price: line.baseUnitPrice.toString(),
      options: line.options.map((option) => ({
        option_id: option.optionId.toString(),
        option_group_id: option.optionGroupId.toString(),
        option_group_name: option.optionGroupName,
        option_name: option.optionName,
        additional_price: option.additionalPrice.toString(),
      })),
      unit_price: line.unitPrice.toString(),
      quantity: line.quantity,
      gross_amount: line.grossAmount.toString(),
      discount_amount: line.discountAmount.toString(),
      net_amount: line.netAmount.toString(),
    })),
    subtotal_amount: quote.subtotalAmount.toString(),
    discount_amount: quote.discountAmount.toString(),
    total_amount: quote.totalAmount.toString(),
    applied_promotions: quote.appliedPromotions.map((promo) => ({
      promotion_id: promo.promotionId.toString(),
      promotion_name: promo.promotionName,
      promotion_type: promo.promotionType,
      amount: promo.amount.toString(),
      line_discounts: promo.lineDiscounts.map((discount) => ({
        client_line_key: discount.lineId,
        amount: discount.amount.toString(),
      })),
      combinability: promo.conditionSummary.combinability,
      priority: promo.conditionSummary.priority,
    })),
  };
}

function parseOptionalDate(value: string | undefined, label: string): Date | undefined {
  if (value === undefined || value === '') return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`${label}가 유효한 ISO-8601이 아닙니다.`);
  }
  return date;
}
