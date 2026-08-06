import { Body, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CafeLedgerTransactionType } from '@prisma/client';

import {
  ACCESS_TOKEN_SECURITY_SCHEME,
  IDEMPOTENCY_KEY_HEADER,
  IdempotencyKey,
  parseIdString,
} from '@/common/http';
import {
  JwtAuthGuard,
  PermissionGrantGuard,
  RequireGlobalPermission,
} from '@/identity/auth';

import { CafeKeeperGuard } from '../accounts/cafe-keeper.guard';
import {
  CurrentCafeKeeper,
  type CafeKeeperPrincipal,
} from '../accounts/cafe-principal';
import {
  ManualAdjustmentBodyDto,
  PostedLedgerTransactionDto,
  WalletIdParamDto,
} from './dto/ledger.dto';
import { LedgerPostingService } from './ledger-posting.service';

@ApiTags('jraum-wallets')
@Controller('jraum/wallets')
export class WalletsController {
  constructor(private readonly ledgerPostingService: LedgerPostingService) {}

  @Post(':id/manual-adjustments')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard, PermissionGrantGuard)
  @RequireGlobalPermission('LEDGER_ADJUST')
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '지갑 수동 조정(카페지기 + LEDGER_ADJUST)' })
  @ApiOkResponse({ type: PostedLedgerTransactionDto })
  async manualAdjust(
    @CurrentCafeKeeper() keeper: CafeKeeperPrincipal,
    @IdempotencyKey() idempotencyKey: string,
    @Param() params: WalletIdParamDto,
    @Body() body: ManualAdjustmentBodyDto,
  ): Promise<PostedLedgerTransactionDto> {
    const result = await this.ledgerPostingService.post({
      walletId: parseIdString(params.id, 'id'),
      transactionType: CafeLedgerTransactionType.MANUAL_ADJUSTMENT,
      walletDelta: BigInt(body.wallet_delta),
      sourceType: 'MANUAL_ADJUSTMENT',
      sourceId: parseIdString(body.reference_id, 'reference_id'),
      idempotencyKey,
      actorUserId: keeper.userId,
      actorCafeAccountId: keeper.cafeAccountId,
      metadata:
        body.note === undefined || body.note === null || body.note.trim() === ''
          ? undefined
          : { note: body.note.trim() },
    });
    return {
      ledger_transaction_id: result.ledgerTransactionId.toString(),
      wallet_id: result.walletId.toString(),
      balance: result.balance.toString(),
      version: result.version.toString(),
      replayed: result.replayed,
    };
  }
}
