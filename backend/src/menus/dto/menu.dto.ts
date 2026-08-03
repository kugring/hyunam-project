import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { OptionSelectionMode, PromotionScope, PromotionType } from '@prisma/client';

export class CreateMenuDto {
  @IsString() name!: string;
  @IsInt() @Min(0) price!: number;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() image_url?: string;
  @IsOptional() @IsBoolean() is_free?: boolean;
  @IsOptional() @IsBoolean() is_season?: boolean;
}

export class UpdateMenuDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() image_url?: string;
  @IsOptional() @IsBoolean() is_active?: boolean;
  @IsOptional() @IsBoolean() is_sold_out?: boolean;
  @IsOptional() @IsBoolean() is_free?: boolean;
  @IsOptional() @IsBoolean() is_season?: boolean;
}

export class DisplayOrderItem {
  @IsString() id!: string;
  @IsInt() display_order!: number;
}
export class DisplayOrderDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => DisplayOrderItem)
  items!: DisplayOrderItem[];
}

export class CreateOptionGroupDto {
  @IsString() name!: string;
  @IsOptional() selection_mode?: OptionSelectionMode;
  @IsOptional() @IsBoolean() is_required?: boolean;
}

export class CreateOptionDto {
  @IsString() group_id!: string;
  @IsString() name!: string;
  @IsOptional() @IsInt() @Min(0) price?: number;
}

export class UpdateOptionDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsBoolean() is_active?: boolean;
  @IsOptional() @IsBoolean() is_sold_out?: boolean;
}

export class LinkOptionItem {
  @IsString() option_id!: string;
  @IsOptional() @IsBoolean() is_default?: boolean;
}
export class LinkMenuOptionsDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => LinkOptionItem)
  options!: LinkOptionItem[];
}

export class UpdateCafeSettingDto {
  @IsOptional() @IsBoolean() is_all_free?: boolean;
}

export class CreatePromotionDto {
  @IsString() name!: string;
  type!: PromotionType;
  scope!: PromotionScope;
  @IsOptional() @IsString() menu_id?: string;
  @IsOptional() @IsInt() @Min(0) amount_off?: number;
  @IsOptional() @IsString() starts_at?: string;
  @IsOptional() @IsString() ends_at?: string;
}

export class UpdatePromotionDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsBoolean() is_enabled?: boolean;
  @IsOptional() @IsInt() @Min(0) amount_off?: number;
  @IsOptional() @IsString() starts_at?: string;
  @IsOptional() @IsString() ends_at?: string;
}
