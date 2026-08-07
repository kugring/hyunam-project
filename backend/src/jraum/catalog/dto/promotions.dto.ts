import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { ApiAmountProperty, ApiIdProperty, IsIdString } from '@/common/http';

export class PromotionIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class CreatePromotionBodyDto {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  promotion_type!: string;

  @ApiProperty({ type: Object })
  @IsObject()
  conditions!: Record<string, unknown>;

  @ApiProperty({ type: Object })
  @IsObject()
  benefit!: Record<string, unknown>;

  @ApiProperty({ description: 'ISO-8601' })
  @IsDateString()
  starts_at!: string;

  @ApiPropertyOptional({ nullable: true, type: String, description: 'ISO-8601' })
  @IsOptional()
  @IsDateString()
  ends_at?: string | null;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  priority!: number;
}

export class PatchPromotionBodyDto extends CreatePromotionBodyDto {}

export class PromotionDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  promotion_type!: string;

  @ApiProperty({ type: Object })
  conditions!: Record<string, unknown>;

  @ApiProperty({ type: Object })
  benefit!: Record<string, unknown>;

  @ApiProperty()
  starts_at!: string;

  @ApiProperty({ nullable: true, type: String })
  ends_at!: string | null;

  @ApiProperty()
  priority!: number;
}

export class PromotionListResponseDto {
  @ApiProperty({ type: [PromotionDto] })
  items!: PromotionDto[];
}

export class DeletePromotionResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class QuoteLineBodyDto {
  @ApiProperty({ maxLength: 80, description: '클라이언트 라인 키(BIGINT 아님)' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  client_line_key!: string;

  @ApiIdProperty()
  @IsIdString()
  menu_id!: string;

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsIdString({ each: true })
  option_ids!: string[];
}

export class PricingQuoteBodyDto {
  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  payment_method!: PaymentMethod;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  cafe_account_id?: string | null;

  @ApiProperty({ type: [QuoteLineBodyDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => QuoteLineBodyDto)
  items!: QuoteLineBodyDto[];
}

export class QuoteOptionSnapshotDto {
  @ApiIdProperty()
  option_id!: string;

  @ApiIdProperty()
  option_group_id!: string;

  @ApiProperty()
  option_group_name!: string;

  @ApiProperty()
  option_name!: string;

  @ApiAmountProperty()
  additional_price!: string;
}

export class QuoteLineDto {
  @ApiProperty()
  client_line_key!: string;

  @ApiIdProperty()
  menu_id!: string;

  @ApiProperty()
  menu_name!: string;

  @ApiIdProperty()
  category_id!: string;

  @ApiProperty()
  category_name!: string;

  @ApiAmountProperty()
  base_unit_price!: string;

  @ApiProperty({ type: [QuoteOptionSnapshotDto] })
  options!: QuoteOptionSnapshotDto[];

  @ApiAmountProperty()
  unit_price!: string;

  @ApiProperty()
  quantity!: number;

  @ApiAmountProperty()
  gross_amount!: string;

  @ApiAmountProperty()
  discount_amount!: string;

  @ApiAmountProperty()
  net_amount!: string;
}

export class AppliedPromotionLineDiscountDto {
  @ApiProperty()
  client_line_key!: string;

  @ApiAmountProperty()
  amount!: string;
}

export class AppliedPromotionDto {
  @ApiIdProperty()
  promotion_id!: string;

  @ApiProperty()
  promotion_name!: string;

  @ApiProperty()
  promotion_type!: string;

  @ApiAmountProperty()
  amount!: string;

  @ApiProperty({ type: [AppliedPromotionLineDiscountDto] })
  line_discounts!: AppliedPromotionLineDiscountDto[];

  @ApiProperty()
  combinability!: string;

  @ApiProperty()
  priority!: number;
}

export class PricingQuoteResponseDto {
  @ApiProperty()
  quoted_at!: string;

  @ApiProperty({ description: '주간 시작(UTC 자정 기준 서울 주차)' })
  week_start!: string;

  @ApiProperty({ enum: PaymentMethod })
  payment_method!: PaymentMethod;

  @ApiIdProperty({ nullable: true })
  cafe_account_id!: string | null;

  @ApiProperty({ type: [QuoteLineDto] })
  lines!: QuoteLineDto[];

  @ApiAmountProperty()
  subtotal_amount!: string;

  @ApiAmountProperty()
  discount_amount!: string;

  @ApiAmountProperty()
  total_amount!: string;

  @ApiProperty({ type: [AppliedPromotionDto] })
  applied_promotions!: AppliedPromotionDto[];
}
