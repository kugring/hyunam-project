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
  parseAmountString,
  parseIdString,
} from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import { CafeKeeperGuard } from '../accounts/cafe-keeper.guard';
import {
  CurrentCafeKeeper,
  type CafeKeeperPrincipal,
} from '../accounts/cafe-principal';
import {
  CreatePointChargeRequestBodyDto,
  ListPointChargeRequestsQueryDto,
  PointChargeCommandResultDto,
  PointChargeRequestIdParamDto,
  PointChargeRequestListResponseDto,
} from './dto/charges.dto';
import { PointChargeQueryService } from './point-charge-query.service';
import {
  PointChargeService,
  type PointChargeRequestResult,
} from './point-charge.service';

@ApiTags('jraum-charges')
@Controller('jraum/point-charge-requests')
export class PointChargeRequestsController {
  constructor(
    private readonly pointChargeService: PointChargeService,
    private readonly pointChargeQueryService: PointChargeQueryService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '포인트 충전 요청 생성' })
  @ApiOkResponse({ type: PointChargeCommandResultDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @IdempotencyKey() idempotencyKey: string,
    @Body() body: CreatePointChargeRequestBodyDto,
  ): Promise<PointChargeCommandResultDto> {
    const result = await this.pointChargeService.createRequest({
      cafeAccountId: parseIdString(body.cafe_account_id, 'cafe_account_id'),
      amount: parseAmountString(body.amount, 'amount'),
      requestedByUserId: principal.userId,
      idempotencyKey,
      note: body.note ?? undefined,
    });
    return toCommandResult(result);
  }

  @Get()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '충전 요청 목록(소유자 또는 카페지기)' })
  @ApiOkResponse({ type: PointChargeRequestListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListPointChargeRequestsQueryDto,
  ): Promise<PointChargeRequestListResponseDto> {
    return this.pointChargeQueryService.list({
      actorUserId: principal.userId,
      cafeAccountId:
        query.cafe_account_id === undefined
          ? undefined
          : parseIdString(query.cafe_account_id, 'cafe_account_id'),
      status: query.status,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/complete')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '충전 요청 승인·원장 반영' })
  @ApiOkResponse({ type: PointChargeCommandResultDto })
  async complete(
    @CurrentCafeKeeper() keeper: CafeKeeperPrincipal,
    @IdempotencyKey() idempotencyKey: string,
    @Param() params: PointChargeRequestIdParamDto,
  ): Promise<PointChargeCommandResultDto> {
    const result = await this.pointChargeService.resolveRequest({
      requestId: parseIdString(params.id, 'id'),
      action: 'COMPLETE',
      actorUserId: keeper.userId,
      idempotencyKey,
    });
    return toCommandResult(result);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '충전 요청 취소(소유자 또는 카페지기)' })
  @ApiOkResponse({ type: PointChargeCommandResultDto })
  async cancel(
    @CurrentPrincipal() principal: AuthPrincipal,
    @IdempotencyKey() idempotencyKey: string,
    @Param() params: PointChargeRequestIdParamDto,
  ): Promise<PointChargeCommandResultDto> {
    const result = await this.pointChargeService.resolveRequest({
      requestId: parseIdString(params.id, 'id'),
      action: 'CANCEL',
      actorUserId: principal.userId,
      idempotencyKey,
    });
    return toCommandResult(result);
  }
}

function toCommandResult(result: PointChargeRequestResult): PointChargeCommandResultDto {
  return {
    request_id: result.requestId.toString(),
    cafe_account_id: result.cafeAccountId.toString(),
    amount: result.amount.toString(),
    status: result.status,
    expires_at: result.expiresAt.toISOString(),
    ledger_transaction_id: result.ledgerTransactionId?.toString() ?? null,
    replayed: result.replayed,
  };
}
