import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderItemDto {
  @IsString()
  menu_id!: string;

  @IsInt()
  @Min(1)
  @Max(10) // CART_ITEM_MAX (서비스에서 env로 한 번 더 확인)
  quantity!: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  option_ids?: string[];

  @IsOptional()
  @IsBoolean()
  apply_weekly_free?: boolean;
}

export class PostPointOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20) // CART_ITEMS_MAX
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items!: OrderItemDto[];
}
