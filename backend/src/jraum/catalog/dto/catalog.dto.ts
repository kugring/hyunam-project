import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiAmountProperty, ApiIdProperty, IsIdString } from '@/common/http';

export class MenuIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class OptionGroupIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class OptionIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class CreateMenuBodyDto {
  @ApiIdProperty()
  @IsIdString()
  category_id!: string;

  @ApiProperty({ maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @ApiAmountProperty()
  @IsString()
  base_price!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  image_file_id?: string | null;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sort_order!: number;
}

export class PatchMenuBodyDto extends CreateMenuBodyDto {}

export class CreateOptionGroupBodyDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiProperty()
  @IsBoolean()
  required!: boolean;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  min_select!: number;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  max_select!: number;
}

export class PatchOptionGroupBodyDto extends CreateOptionGroupBodyDto {}

export class CreateOptionBodyDto {
  @ApiIdProperty()
  @IsIdString()
  option_group_id!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiAmountProperty()
  @IsString()
  additional_price!: string;

  @ApiProperty()
  @IsBoolean()
  is_default!: boolean;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sort_order!: number;
}

export class PatchOptionBodyDto extends CreateOptionBodyDto {}

export class MenuCategoryDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  sort_order!: number;
}

export class CafeOptionDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  option_group_id!: string;

  @ApiProperty()
  name!: string;

  @ApiAmountProperty()
  additional_price!: string;

  @ApiProperty()
  is_default!: boolean;

  @ApiProperty()
  sort_order!: number;
}

export class OptionGroupDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  required!: boolean;

  @ApiProperty()
  min_select!: number;

  @ApiProperty()
  max_select!: number;

  @ApiProperty({ type: [CafeOptionDto] })
  options!: CafeOptionDto[];
}

export class MenuOptionGroupDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ type: OptionGroupDto })
  option_group!: OptionGroupDto;
}

export class CafeMenuDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  category_id!: string;

  @ApiProperty()
  name!: string;

  @ApiAmountProperty()
  base_price!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiIdProperty({ nullable: true })
  image_file_id!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ type: [MenuOptionGroupDto] })
  option_groups!: MenuOptionGroupDto[];
}

export class MenuCategoryListResponseDto {
  @ApiProperty({ type: [MenuCategoryDto] })
  items!: MenuCategoryDto[];
}

export class CafeMenuListResponseDto {
  @ApiProperty({ type: [CafeMenuDto] })
  items!: CafeMenuDto[];
}

export class OptionGroupListResponseDto {
  @ApiProperty({ type: [OptionGroupDto] })
  items!: OptionGroupDto[];
}

export class DeleteCatalogResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
