import {
  BadRequestException,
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
  PermissionGrantGuard,
  RequireGlobalPermission,
  type AuthPrincipal,
} from '@/identity/auth';

import { CafeKeeperGuard } from '../accounts/cafe-keeper.guard';
import {
  LedgerTransactionDetailDto,
  LedgerTransactionIdParamDto,
  LedgerTransactionListResponseDto,
  ListLedgerTransactionsQueryDto,
  PostedLedgerTransactionDto,
  ReconciliationQueryDto,
  WalletReconciliationDto,
} from './dto/ledger.dto';
import { LedgerPostingService } from './ledger-posting.service';
import { LedgerQueryService } from './ledger-query.service';
import { LedgerReconciliationService } from './ledger-reconciliation.service';

@ApiTags('jraum-ledger')
@Controller('jraum/ledger')
export class LedgerController {
  constructor(
    private readonly ledgerQueryService: LedgerQueryService,
    private readonly ledgerPostingService: LedgerPostingService,
    private readonly ledgerReconciliationService: LedgerReconciliationService,
  ) {}

  @Get('transactions')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '원장 거래 목록' })
  @ApiOkResponse({ type: LedgerTransactionListResponseDto })
  list(
    @Query() query: ListLedgerTransactionsQueryDto,
  ): Promise<LedgerTransactionListResponseDto> {
    return this.ledgerQueryService.list({
      walletId:
        query.wallet_id === undefined
          ? undefined
          : parseIdString(query.wallet_id, 'wallet_id'),
      transactionType: query.transaction_type,
      from: parseOptionalDate(query.from, 'from'),
      to: parseOptionalDate(query.to, 'to'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get('transactions/:id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '원장 거래·분개 상세' })
  @ApiOkResponse({ type: LedgerTransactionDetailDto })
  get(@Param() params: LedgerTransactionIdParamDto): Promise<LedgerTransactionDetailDto> {
    return this.ledgerQueryService.get(parseIdString(params.id, 'id'));
  }

  @Post('transactions/:id/reverse')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, PermissionGrantGuard)
  @RequireGlobalPermission('LEDGER_ADJUST')
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '원장 역거래(LEDGER_ADJUST)' })
  @ApiOkResponse({ type: PostedLedgerTransactionDto })
  async reverse(
    @CurrentPrincipal() principal: AuthPrincipal,
    @IdempotencyKey() idempotencyKey: string,
    @Param() params: LedgerTransactionIdParamDto,
  ): Promise<PostedLedgerTransactionDto> {
    const result = await this.ledgerPostingService.reverse({
      originalTransactionId: parseIdString(params.id, 'id'),
      idempotencyKey,
      actorUserId: principal.userId,
    });
    return {
      ledger_transaction_id: result.ledgerTransactionId.toString(),
      wallet_id: result.walletId.toString(),
      balance: result.balance.toString(),
      version: result.version.toString(),
      replayed: result.replayed,
    };
  }

  @Get('reconciliation')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '지갑 원장 대사' })
  @ApiOkResponse({ type: WalletReconciliationDto })
  async reconcile(@Query() query: ReconciliationQueryDto): Promise<WalletReconciliationDto> {
    const result = await this.ledgerReconciliationService.reconcileWallet(
      parseIdString(query.wallet_id, 'wallet_id'),
    );
    return {
      wallet_id: result.walletId.toString(),
      projected_balance: result.projectedBalance.toString(),
      ledger_balance: result.ledgerBalance.toString(),
      difference: result.difference.toString(),
      matches: result.matches,
    };
  }
}

function parseOptionalDate(value: string | undefined, field: string): Date | undefined {
  if (value === undefined) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`${field}은(는) ISO-8601 시각이어야 합니다.`);
  }
  return date;
}
