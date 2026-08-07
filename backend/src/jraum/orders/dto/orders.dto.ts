import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CafeOrderStatus, CashOrderRequestStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { ApiAmountProperty, ApiIdProperty, IsIdString } from '@/common/http';

export class OrderIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class OrderLineBodyDto {
  @ApiProperty({ maxLength: 80, description: '클라이언트 라인 키(BIGINT 아님)' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  client_line_key!: string;

  @ApiIdProperty()
  @IsIdString()
  menu_id!: string;

  @ApiProperty({ minimum: 1, maximum: 99 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  quantity!: number;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsIdString({ each: true })
  option_ids!: string[];
}

export class CreatePointOrderBodyDto {
  @ApiProperty({ type: [OrderLineBodyDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OrderLineBodyDto)
  items!: OrderLineBodyDto[];

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  reordered_from_order_id?: string | null;
}

export class OrderTransitionBodyDto {
  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}

export class ListOrdersQueryDto {
  @ApiPropertyOptional({ enum: CafeOrderStatus })
  @IsOptional()
  @IsEnum(CafeOrderStatus)
  status?: CafeOrderStatus;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  payment_method?: PaymentMethod;

  @ApiPropertyOptional({ description: 'created_at 하한 ISO-8601' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'created_at 상한 ISO-8601' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  cafe_account_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  call_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  order_number?: string;

  @ApiPropertyOptional({ description: 'cursor 페이지네이션' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, description: '기본 20, 최대 100' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class OrderItemOptionDto {
  @ApiIdProperty({ nullable: true })
  option_id!: string | null;

  @ApiProperty()
  option_group_name!: string;

  @ApiProperty()
  option_name!: string;

  @ApiAmountProperty()
  option_unit_price!: string;

  @ApiProperty()
  quantity!: number;
}

export class OrderItemDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty({ nullable: true })
  menu_id!: string | null;

  @ApiProperty()
  menu_name!: string;

  @ApiProperty({ nullable: true, type: String })
  menu_category!: string | null;

  @ApiAmountProperty()
  base_unit_price!: string;

  @ApiProperty()
  quantity!: number;

  @ApiAmountProperty()
  gross_amount!: string;

  @ApiAmountProperty()
  discount_amount!: string;

  @ApiAmountProperty()
  net_amount!: string;

  @ApiProperty({ type: [OrderItemOptionDto] })
  options!: OrderItemOptionDto[];
}

export class OrderAdjustmentDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty({ nullable: true })
  promotion_id!: string | null;

  @ApiProperty()
  adjustment_type!: string;

  @ApiProperty({ nullable: true, type: String })
  promotion_name!: string | null;

  @ApiAmountProperty()
  amount!: string;

  @ApiProperty({ nullable: true, type: Object })
  metadata!: unknown;
}

export class OrderDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  order_number!: string;

  @ApiIdProperty({ nullable: true })
  cafe_account_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  call_name!: string | null;

  @ApiProperty({ enum: PaymentMethod })
  payment_method!: PaymentMethod;

  @ApiProperty({ enum: CafeOrderStatus })
  status!: CafeOrderStatus;

  @ApiAmountProperty()
  subtotal_amount!: string;

  @ApiAmountProperty()
  discount_amount!: string;

  @ApiAmountProperty()
  total_amount!: string;

  @ApiIdProperty({ nullable: true })
  reordered_from_order_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  completed_at!: string | null;

  @ApiProperty({ nullable: true, type: String })
  cancelled_at!: string | null;

  @ApiProperty({ nullable: true, type: String })
  refunded_at!: string | null;

  @ApiProperty()
  created_at!: string;

  @ApiProperty({ type: [OrderItemDto] })
  items!: OrderItemDto[];

  @ApiProperty({ type: [OrderAdjustmentDto] })
  adjustments!: OrderAdjustmentDto[];
}

export class OrderPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class OrderListResponseDto {
  @ApiProperty({ type: [OrderDto] })
  items!: OrderDto[];

  @ApiProperty({ type: OrderPageInfoDto })
  page_info!: OrderPageInfoDto;
}

export class PointOrderResultDto {
  @ApiIdProperty()
  order_id!: string;

  @ApiProperty()
  order_number!: string;

  @ApiProperty({ enum: CafeOrderStatus })
  status!: CafeOrderStatus;

  @ApiAmountProperty()
  subtotal_amount!: string;

  @ApiAmountProperty()
  discount_amount!: string;

  @ApiAmountProperty()
  total_amount!: string;

  @ApiIdProperty({ nullable: true })
  ledger_transaction_id!: string | null;

  @ApiProperty()
  replayed!: boolean;
}

export class OrderTransitionResultDto {
  @ApiIdProperty()
  order_id!: string;

  @ApiIdProperty()
  status_history_id!: string;

  @ApiProperty({ enum: CafeOrderStatus })
  from_status!: CafeOrderStatus;

  @ApiProperty({ enum: CafeOrderStatus })
  to_status!: CafeOrderStatus;

  @ApiIdProperty({ nullable: true })
  ledger_transaction_id!: string | null;

  @ApiIdProperty({ nullable: true })
  weekly_free_reversal_id!: string | null;

  @ApiProperty()
  replayed!: boolean;
}

export class CreateCashOrderRequestBodyDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  call_name!: string;

  @ApiProperty({ type: [OrderLineBodyDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OrderLineBodyDto)
  items!: OrderLineBodyDto[];
}

export class CashOrderRequestDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  request_number!: string;

  @ApiProperty()
  call_name!: string;

  @ApiProperty({ enum: CashOrderRequestStatus })
  status!: CashOrderRequestStatus;

  @ApiAmountProperty()
  subtotal_amount!: string;

  @ApiAmountProperty()
  discount_amount!: string;

  @ApiAmountProperty()
  total_amount!: string;

  @ApiProperty()
  expires_at!: string;

  @ApiIdProperty({ nullable: true })
  cafe_order_id!: string | null;

  @ApiProperty()
  created_at!: string;
}

export class CashOrderRequestResultDto {
  @ApiIdProperty()
  request_id!: string;

  @ApiProperty()
  request_number!: string;

  @ApiProperty({ enum: CashOrderRequestStatus })
  status!: CashOrderRequestStatus;

  @ApiProperty()
  expires_at!: string;

  @ApiIdProperty({ nullable: true })
  cafe_order_id!: string | null;

  @ApiProperty()
  replayed!: boolean;
}

export class CashOrderRequestListQueryDto {
  @ApiPropertyOptional({ description: 'cursor 페이지네이션' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, description: '기본 20, 최대 100' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CashOrderRequestListResponseDto {
  @ApiProperty({ type: [CashOrderRequestDto] })
  items!: CashOrderRequestDto[];

  @ApiProperty({ type: OrderPageInfoDto })
  page_info!: OrderPageInfoDto;
}

export class CashOrderRequestIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}
