import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PointChargeRequestStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { ApiAmountProperty, ApiIdProperty, IsAmountString, IsIdString } from '@/common/http';

export class PointChargeRequestIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class CreatePointChargeRequestBodyDto {
  @ApiIdProperty()
  @IsIdString()
  cafe_account_id!: string;

  @ApiAmountProperty()
  @IsAmountString()
  amount!: string;

  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class ListPointChargeRequestsQueryDto {
  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  cafe_account_id?: string;

  @ApiPropertyOptional({ enum: PointChargeRequestStatus })
  @IsOptional()
  @IsEnum(PointChargeRequestStatus)
  status?: PointChargeRequestStatus;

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

export class PointChargeRequestDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  cafe_account_id!: string;

  @ApiAmountProperty()
  amount!: string;

  @ApiProperty({ enum: PointChargeRequestStatus })
  status!: PointChargeRequestStatus;

  @ApiIdProperty({ nullable: true })
  requested_by_user_id!: string | null;

  @ApiIdProperty({ nullable: true })
  resolved_by_user_id!: string | null;

  @ApiProperty()
  expires_at!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  resolved_at!: string | null;

  @ApiIdProperty({ nullable: true })
  ledger_transaction_id!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  note!: string | null;

  @ApiProperty()
  created_at!: string;
}

export class PointChargePageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class PointChargeRequestListResponseDto {
  @ApiProperty({ type: [PointChargeRequestDto] })
  items!: PointChargeRequestDto[];

  @ApiProperty({ type: PointChargePageInfoDto })
  page_info!: PointChargePageInfoDto;
}

export class PointChargeCommandResultDto {
  @ApiIdProperty()
  request_id!: string;

  @ApiIdProperty()
  cafe_account_id!: string;

  @ApiAmountProperty()
  amount!: string;

  @ApiProperty({ enum: PointChargeRequestStatus })
  status!: PointChargeRequestStatus;

  @ApiProperty()
  expires_at!: string;

  @ApiIdProperty({ nullable: true })
  ledger_transaction_id!: string | null;

  @ApiProperty()
  replayed!: boolean;
}

export class DirectChargeBodyDto {
  @ApiAmountProperty()
  @IsAmountString()
  amount!: string;

  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class DirectChargeResultDto {
  @ApiIdProperty()
  cafe_account_id!: string;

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
