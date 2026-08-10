import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CafeAccountType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { ApiAmountProperty, ApiIdProperty, IsIdString } from '@/common/http';

export class CafeAccountIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListCafeAccountsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  q?: string;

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

export class CreateCafeAccountBodyDto {
  @ApiProperty({ enum: CafeAccountType })
  @IsEnum(CafeAccountType)
  account_type!: CafeAccountType;

  @ApiIdProperty({ nullable: true, required: false })
  @ValidateIf((body: CreateCafeAccountBodyDto) => body.account_type === CafeAccountType.USER)
  @IsIdString()
  user_id?: string;

  @ApiPropertyOptional({ description: '출생연도 뒤 2자리' })
  @ValidateIf((body: CreateCafeAccountBodyDto) => body.account_type === CafeAccountType.USER)
  @Matches(/^\d{2}$/)
  birth_year_suffix?: string;

  @ApiIdProperty({ nullable: true, required: false })
  @ValidateIf((body: CreateCafeAccountBodyDto) => body.account_type === CafeAccountType.TEAM)
  @IsIdString()
  team_id?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  display_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_keeper?: boolean;
}

export class PatchCafeAccountBodyDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  display_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_keeper?: boolean;

  @ApiPropertyOptional({ pattern: '^[0-9]{6}$' })
  @IsOptional()
  @Matches(/^[0-9]{6}$/)
  pin?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  reissue_pin?: boolean;
}

export class VerifyPinBodyDto {
  @ApiProperty({ pattern: '^[0-9]{6}$' })
  @Matches(/^[0-9]{6}$/)
  pin!: string;

  @ApiProperty({ maxLength: 200, description: '키오스크 client 식별자(BIGINT 아님)' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  client_key!: string;
}


export class ChangePinBodyDto {
  @ApiProperty({ pattern: '^[0-9]{6}$' })
  @Matches(/^[0-9]{6}$/)
  new_pin!: string;
}

export class CafeAccountDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty({ enum: CafeAccountType })
  account_type!: CafeAccountType;

  @ApiIdProperty({ nullable: true })
  user_id!: string | null;

  @ApiIdProperty({ nullable: true })
  team_id!: string | null;

  @ApiProperty()
  display_name!: string;

  @ApiProperty()
  pin_change_required!: boolean;

  @ApiProperty()
  is_keeper!: boolean;

  @ApiAmountProperty()
  balance!: string;
}

export class CreatedCafeAccountDto extends CafeAccountDto {
  @ApiProperty({ pattern: '^[0-9]{6}$' })
  temporary_pin!: string;
}

export class CafeAccountPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class CafeAccountListResponseDto {
  @ApiProperty({ type: [CafeAccountDto] })
  items!: CafeAccountDto[];

  @ApiProperty({ type: CafeAccountPageInfoDto })
  page_info!: CafeAccountPageInfoDto;
}

export class CafeWalletDto {
  @ApiIdProperty()
  cafe_account_id!: string;

  @ApiIdProperty()
  wallet_id!: string;

  @ApiAmountProperty()
  balance!: string;
}

export class PinSessionDto {
  @ApiProperty()
  token!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  expires_at!: string;
}

export class VerifyPinResponseDto {
  @ApiIdProperty()
  cafe_account_id!: string;

  @ApiProperty({ enum: CafeAccountType })
  account_type!: CafeAccountType;

  @ApiProperty()
  display_name!: string;

  @ApiAmountProperty()
  balance!: string;

  @ApiProperty()
  pin_change_required!: boolean;

  @ApiProperty({ type: PinSessionDto })
  session!: PinSessionDto;
}

export class ChangePinResponseDto {
  @ApiIdProperty()
  cafe_account_id!: string;

  @ApiProperty()
  pin_change_required!: boolean;

  @ApiProperty({ type: PinSessionDto })
  session!: PinSessionDto;
}

export class DeleteCafeAccountResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class ReissuedPinCafeAccountDto extends CafeAccountDto {
  @ApiProperty({ pattern: '^[0-9]{6}$' })
  temporary_pin!: string;
}
