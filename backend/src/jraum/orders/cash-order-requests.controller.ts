import {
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

import { CafeKeeperGuard } from '../accounts';
import { CashOrderRequestService, type CashRequestResult } from './cash-order-request.service';
import {
  CashOrderRequestDto,
  CashOrderRequestIdParamDto,
  CashOrderRequestListQueryDto,
  CashOrderRequestListResponseDto,
  CashOrderRequestResultDto,
  CreateCashOrderRequestBodyDto,
} from './dto/orders.dto';
import { OrderQueryService } from './order-query.service';

@ApiTags('jraum-cash-order-requests')
@Controller('jraum/cash-order-requests')
export class CashOrderRequestsController {
  constructor(
    private readonly cashOrderRequestService: CashOrderRequestService,
    private readonly orderQueryService: OrderQueryService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '현금 주문 버튼·5분 가격 보장 요청 생성' })
  @ApiOkResponse({ type: CashOrderRequestResultDto })
  async create(
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: CreateCashOrderRequestBodyDto,
  ): Promise<CashOrderRequestResultDto> {
    const result = await this.cashOrderRequestService.create({
      callName: body.call_name,
      idempotencyKey,
      items: body.items.map((item) => ({
        clientLineId: item.client_line_key,
        menuId: parseIdString(item.menu_id, 'menu_id'),
        quantity: item.quantity,
        optionIds: item.option_ids.map((id) => parseIdString(id, 'option_ids')),
      })),
    });
    return toCashResult(result);
  }

  @Get()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '활성 현금 요청 목록' })
  @ApiOkResponse({ type: CashOrderRequestListResponseDto })
  list(
    @Query() query: CashOrderRequestListQueryDto,
  ): Promise<CashOrderRequestListResponseDto> {
    return this.orderQueryService.listCashRequests({
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: '현금 요청 상태' })
  @ApiOkResponse({ type: CashOrderRequestDto })
  get(@Param() params: CashOrderRequestIdParamDto): Promise<CashOrderRequestDto> {
    return this.orderQueryService.getCashRequest(parseIdString(params.id, 'id'));
  }

  @Post(':id/confirm-receipt')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '현금 수납 확인·CafeOrder 생성' })
  @ApiOkResponse({ type: CashOrderRequestResultDto })
  async confirmReceipt(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CashOrderRequestIdParamDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<CashOrderRequestResultDto> {
    const result = await this.cashOrderRequestService.resolve({
      requestId: parseIdString(params.id, 'id'),
      action: 'CONFIRM',
      idempotencyKey,
      actorUserId: principal.userId,
    });
    return toCashResult(result);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '현금 요청 취소' })
  @ApiOkResponse({ type: CashOrderRequestResultDto })
  async cancel(
    @Param() params: CashOrderRequestIdParamDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<CashOrderRequestResultDto> {
    const result = await this.cashOrderRequestService.resolve({
      requestId: parseIdString(params.id, 'id'),
      action: 'CANCEL',
      idempotencyKey,
    });
    return toCashResult(result);
  }
}

function toCashResult(result: CashRequestResult): CashOrderRequestResultDto {
  return {
    request_id: result.requestId.toString(10),
    request_number: result.requestNumber,
    status: result.status,
    expires_at: result.expiresAt.toISOString(),
    cafe_order_id: result.cafeOrderId?.toString(10) ?? null,
    replayed: result.replayed,
  };
}
