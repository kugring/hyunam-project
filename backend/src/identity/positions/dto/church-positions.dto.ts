import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class ChurchPositionIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class CreateChurchPositionBodyDto {
  @ApiProperty({ example: 'STAFF', maxLength: 50 })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  authority_level!: number;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  display_order!: number;
}

export class PatchChurchPositionBodyDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  authority_level?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  display_order?: number;
}

export class ChurchPositionDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  authority_level!: number;

  @ApiProperty()
  display_order!: number;
}

export class ChurchPositionListResponseDto {
  @ApiProperty({ type: [ChurchPositionDto] })
  items!: ChurchPositionDto[];
}

export class DeleteChurchPositionResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
