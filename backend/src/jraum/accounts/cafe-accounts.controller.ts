import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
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
import { CafeAccountType } from '@prisma/client';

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

import {
  DirectChargeBodyDto,
  DirectChargeResultDto,
} from '../charges/dto/charges.dto';
import { PointChargeService } from '../charges/point-charge.service';
import { CafeAccountLifecycleService } from './cafe-account-lifecycle.service';
import { CafeAccountQueryService } from './cafe-account-query.service';
import { CafeAccountReadGuard } from './cafe-account-read.guard';
import { CafeKeeperGuard } from './cafe-keeper.guard';
import { CafePinGuard } from './cafe-pin.guard';
import {
  CafeAccountDto,
  CafeAccountIdParamDto,
  CafeAccountListResponseDto,
  CafeWalletDto,
  ChangePinBodyDto,
  ChangePinResponseDto,
  CreateCafeAccountBodyDto,
  CreatedCafeAccountDto,
  DeleteCafeAccountResponseDto,
  ListCafeAccountsQueryDto,
  PatchCafeAccountBodyDto,
  ReissuedPinCafeAccountDto,
  VerifyPinBodyDto,
  VerifyPinResponseDto,
} from './dto/cafe-accounts.dto';
import {
  CurrentCafeKeeper,
  CurrentPinSession,
  type CafeKeeperPrincipal,
  type PinSessionPrincipal,
} from './cafe-principal';
import { PinAuthenticationService } from './pin-authentication.service';
import { RequirePinSession } from './pin-session.metadata';
import { PinSessionTokenService } from './pin-session-token.service';

@ApiTags('jraum-accounts')
@Controller('jraum/accounts')
export class CafeAccountsController {
  constructor(
    private readonly accountQueryService: CafeAccountQueryService,
    private readonly accountLifecycleService: CafeAccountLifecycleService,
    private readonly pinAuthenticationService: PinAuthenticationService,
    private readonly pinSessionTokenService: PinSessionTokenService,
    private readonly pointChargeService: PointChargeService,
  ) {}

  @Get()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '활성 CafeAccount 관리 검색' })
  @ApiOkResponse({ type: CafeAccountListResponseDto })
  list(@Query() query: ListCafeAccountsQueryDto): Promise<CafeAccountListResponseDto> {
    return this.accountQueryService.listAccounts({
      q: query.q,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '사용자·Team 계정 생성' })
  @ApiOkResponse({ type: CreatedCafeAccountDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateCafeAccountBodyDto,
  ): Promise<CreatedCafeAccountDto> {
    if (body.account_type === CafeAccountType.USER) {
      if (body.user_id === undefined || body.birth_year_suffix === undefined) {
        throw new BadRequestException('USER 계정은 user_id와 birth_year_suffix가 필요합니다.');
      }
      const created = await this.accountLifecycleService.createUserAccount({
        actorUserId: principal.userId,
        userId: parseIdString(body.user_id, 'user_id'),
        birthYearSuffix: body.birth_year_suffix,
        displayName: body.display_name,
        isKeeper: body.is_keeper,
      });
      const view = await this.accountQueryService.getAccount(created.cafeAccountId);
      return { ...view, temporary_pin: created.temporaryPin };
    }

    if (body.team_id === undefined || body.display_name === undefined) {
      throw new BadRequestException('TEAM 계정은 team_id와 display_name이 필요합니다.');
    }
    const created = await this.accountLifecycleService.createTeamAccount({
      actorUserId: principal.userId,
      teamId: parseIdString(body.team_id, 'team_id'),
      displayName: body.display_name,
    });
    const view = await this.accountQueryService.getAccount(created.cafeAccountId);
    return { ...view, temporary_pin: created.temporaryPin };
  }

  @Post('verify-pin')
  @HttpCode(200)
  @ApiOperation({ summary: 'PIN 단독 계정 인증·세션 발급' })
  @ApiOkResponse({ type: VerifyPinResponseDto })
  async verifyPin(@Body() body: VerifyPinBodyDto): Promise<VerifyPinResponseDto> {
    const result = await this.pinAuthenticationService.authenticate({
      pin: body.pin,
      clientId: body.client_key,
    });
    return {
      cafe_account_id: result.cafeAccountId.toString(),
      account_type: result.accountType,
      display_name: result.displayName,
      balance: result.balance.toString(),
      pin_change_required: result.pinChangeRequired,
      session: {
        token: result.session.token,
        type: result.session.type,
        expires_at: result.session.expiresAt.toISOString(),
      },
    };
  }

  @Post('change-pin')
  @HttpCode(200)
  @UseGuards(CafePinGuard)
  @RequirePinSession('pin_setup')
  @ApiOperation({ summary: '초기·재발급 PIN 변경' })
  @ApiOkResponse({ type: ChangePinResponseDto })
  async changePin(
    @CurrentPinSession() pinSession: PinSessionPrincipal,
    @Body() body: ChangePinBodyDto,
  ): Promise<ChangePinResponseDto> {
    const changed = await this.accountLifecycleService.changePin(
      pinSession.cafeAccountId,
      body.new_pin,
    );
    const session = this.pinSessionTokenService.issue(
      changed.cafeAccountId,
      'point_order',
    );
    return {
      cafe_account_id: changed.cafeAccountId.toString(),
      pin_change_required: changed.pinChangeRequired,
      session: {
        token: session.token,
        type: session.type,
        expires_at: session.expiresAt.toISOString(),
      },
    };
  }

  @Get(':id')
  @UseGuards(CafeAccountReadGuard)
  @ApiOperation({ summary: '계정 상세·잔액' })
  @ApiOkResponse({ type: CafeAccountDto })
  getOne(@Param() params: CafeAccountIdParamDto): Promise<CafeAccountDto> {
    return this.accountQueryService.getAccount(parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '표시명·PIN·카페지기 여부 수정' })
  @ApiOkResponse({ type: CafeAccountDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CafeAccountIdParamDto,
    @Body() body: PatchCafeAccountBodyDto,
  ): Promise<CafeAccountDto | ReissuedPinCafeAccountDto> {
    const cafeAccountId = parseIdString(params.id, 'id');
    if (body.pin !== undefined && body.reissue_pin === true) {
      throw new BadRequestException('pin과 reissue_pin은 함께 쓸 수 없습니다.');
    }
    if (
      body.display_name === undefined &&
      body.is_keeper === undefined &&
      body.pin === undefined &&
      body.reissue_pin !== true
    ) {
      throw new BadRequestException('수정할 내용이 없습니다.');
    }

    if (body.display_name !== undefined || body.is_keeper !== undefined) {
      await this.accountLifecycleService.updateAccount({
        actorUserId: principal.userId,
        cafeAccountId,
        displayName: body.display_name,
        isKeeper: body.is_keeper,
      });
    }

    if (body.pin !== undefined) {
      await this.accountLifecycleService.changePin(cafeAccountId, body.pin);
    }

    if (body.reissue_pin === true) {
      const reissued = await this.accountLifecycleService.reissuePin({
        actorUserId: principal.userId,
        cafeAccountId,
      });
      const view = await this.accountQueryService.getAccount(cafeAccountId);
      return { ...view, temporary_pin: reissued.temporaryPin };
    }

    return this.accountQueryService.getAccount(cafeAccountId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '계정 사용 중지' })
  @ApiOkResponse({ type: DeleteCafeAccountResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CafeAccountIdParamDto,
  ): Promise<DeleteCafeAccountResponseDto> {
    await this.accountLifecycleService.delete({
      actorUserId: principal.userId,
      cafeAccountId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '계정 복원' })
  @ApiOkResponse({ type: CafeAccountDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CafeAccountIdParamDto,
  ): Promise<CafeAccountDto> {
    const cafeAccountId = parseIdString(params.id, 'id');
    await this.accountLifecycleService.restore({
      actorUserId: principal.userId,
      cafeAccountId,
    });
    return this.accountQueryService.getAccount(cafeAccountId);
  }

  @Post(':id/direct-charges')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: true })
  @ApiOperation({ summary: '카페지기 직접 충전' })
  @ApiOkResponse({ type: DirectChargeResultDto })
  async directCharge(
    @CurrentCafeKeeper() keeper: CafeKeeperPrincipal,
    @IdempotencyKey() idempotencyKey: string,
    @Param() params: CafeAccountIdParamDto,
    @Body() body: DirectChargeBodyDto,
  ): Promise<DirectChargeResultDto> {
    const result = await this.pointChargeService.directCharge({
      cafeAccountId: parseIdString(params.id, 'id'),
      amount: parseAmountString(body.amount, 'amount'),
      actorUserId: keeper.userId,
      idempotencyKey,
      note: body.note ?? undefined,
    });
    return {
      cafe_account_id: result.cafeAccountId.toString(),
      ledger_transaction_id: result.ledgerTransactionId.toString(),
      wallet_id: result.walletId.toString(),
      balance: result.balance.toString(),
      version: result.version.toString(),
      replayed: result.replayed,
    };
  }

  @Get(':id/wallet')
  @UseGuards(CafeAccountReadGuard)
  @ApiOperation({ summary: '지갑 잔액' })
  @ApiOkResponse({ type: CafeWalletDto })
  getWallet(@Param() params: CafeAccountIdParamDto): Promise<CafeWalletDto> {
    return this.accountQueryService.getWallet(parseIdString(params.id, 'id'));
  }
}
