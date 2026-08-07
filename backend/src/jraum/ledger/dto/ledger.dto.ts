import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CafeLedgerTransactionType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

import {
  ApiAmountProperty,
  ApiIdProperty,
  ApiSignedAmountProperty,
  IsIdString,
  MYSQL_SIGNED_BIGINT_MAX,
} from '@/common/http';

const NON_ZERO_SIGNED = /^-?[1-9][0-9]{0,18}$/;

@ValidatorConstraint({ name: 'isNonZeroSignedAmountString', async: false })
class IsNonZeroSignedAmountStringConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string' || !NON_ZERO_SIGNED.test(value)) return false;
    const amount = BigInt(value);
    return amount <= MYSQL_SIGNED_BIGINT_MAX && amount >= -MYSQL_SIGNED_BIGINT_MAX;
  }

  defaultMessage(): string {
    return 'wallet_delta는 0이 아닌 signed BIGINT 10진 문자열이어야 합니다.';
  }
}

export class WalletIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class LedgerTransactionIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ManualAdjustmentBodyDto {
  @ApiSignedAmountProperty({ description: '지갑 잔액 증감(0 제외)' })
  @IsString()
  @Validate(IsNonZeroSignedAmountStringConstraint)
  wallet_delta!: string;

  @ApiIdProperty({ description: '수동 조정 source_id' })
  @IsIdString()
  reference_id!: string;

  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class PostedLedgerTransactionDto {
  @ApiIdProperty()
  ledger_transaction_id!: string;

  @ApiIdProperty()
  wallet_id!: string;

  @ApiAmountProperty()
  balance!: string;

  @ApiAmountProperty()
  version!: string;

  @ApiProperty()
  replayed!: boolean;
}

export class ListLedgerTransactionsQueryDto {
  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  wallet_id?: string;

  @ApiPropertyOptional({ enum: CafeLedgerTransactionType })
  @IsOptional()
  @IsEnum(CafeLedgerTransactionType)
  transaction_type?: CafeLedgerTransactionType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class LedgerTransactionListItemDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty({ enum: CafeLedgerTransactionType })
  transaction_type!: CafeLedgerTransactionType;

  @ApiProperty()
  source_type!: string;

  @ApiIdProperty()
  source_id!: string;

  @ApiIdProperty({ nullable: true })
  reversal_of_transaction_id!: string | null;

  @ApiIdProperty({ nullable: true })
  actor_user_id!: string | null;

  @ApiIdProperty({ nullable: true })
  actor_cafe_account_id!: string | null;

  @ApiProperty()
  occurred_at!: string;

  @ApiProperty()
  created_at!: string;

  @ApiIdProperty({ nullable: true })
  wallet_id!: string | null;
}

export class LedgerPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class LedgerTransactionListResponseDto {
  @ApiProperty({ type: [LedgerTransactionListItemDto] })
  items!: LedgerTransactionListItemDto[];

  @ApiProperty({ type: LedgerPageInfoDto })
  page_info!: LedgerPageInfoDto;
}

export class LedgerEntryDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  ledger_account_id!: string;

  @ApiProperty()
  account_type!: string;

  @ApiProperty()
  direction!: string;

  @ApiAmountProperty()
  amount!: string;

  @ApiAmountProperty({ nullable: true })
  balance_after!: string | null;
}

export class LedgerTransactionDetailDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty({ enum: CafeLedgerTransactionType })
  transaction_type!: CafeLedgerTransactionType;

  @ApiProperty()
  source_type!: string;

  @ApiIdProperty()
  source_id!: string;

  @ApiIdProperty({ nullable: true })
  reversal_of_transaction_id!: string | null;

  @ApiIdProperty({ nullable: true })
  actor_user_id!: string | null;

  @ApiIdProperty({ nullable: true })
  actor_cafe_account_id!: string | null;

  @ApiPropertyOptional({ nullable: true })
  metadata!: unknown;

  @ApiProperty()
  occurred_at!: string;

  @ApiProperty()
  created_at!: string;

  @ApiProperty({ type: [LedgerEntryDto] })
  entries!: LedgerEntryDto[];
}

export class ReconciliationQueryDto {
  @ApiIdProperty()
  @IsIdString()
  wallet_id!: string;
}

export class WalletReconciliationDto {
  @ApiIdProperty()
  wallet_id!: string;

  @ApiAmountProperty()
  projected_balance!: string;

  @ApiAmountProperty()
  ledger_balance!: string;

  @ApiProperty({ description: 'ledger_balance - projected_balance' })
  difference!: string;

  @ApiProperty()
  matches!: boolean;
}
