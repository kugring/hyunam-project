import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChurchMediaSourceType, ChurchMediaType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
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

import { ApiIdProperty, IsIdString } from '@/common/http';

export class ChurchMediaIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListChurchMediaQueryDto {
  @ApiPropertyOptional({ enum: ChurchMediaType })
  @IsOptional()
  @IsEnum(ChurchMediaType)
  media_type?: ChurchMediaType;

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

export class CreateChurchMediaBodyDto {
  @ApiProperty({ enum: ChurchMediaType })
  @IsEnum(ChurchMediaType)
  media_type!: ChurchMediaType;

  @ApiProperty({ maxLength: 250 })
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  title!: string;

  @ApiProperty({ example: '2026-08-03' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  service_date!: string;

  @ApiProperty({ enum: ChurchMediaSourceType })
  @IsEnum(ChurchMediaSourceType)
  source_type!: ChurchMediaSourceType;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(1000)
  external_url?: string | null;

  @ApiIdProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsIdString()
  file_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  description?: string | null;
}

export class PatchChurchMediaBodyDto {
  @ApiPropertyOptional({ enum: ChurchMediaType })
  @IsOptional()
  @IsEnum(ChurchMediaType)
  media_type?: ChurchMediaType;

  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  title?: string;

  @ApiPropertyOptional({ example: '2026-08-03' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  service_date?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ enum: ChurchMediaSourceType })
  @IsOptional()
  @IsEnum(ChurchMediaSourceType)
  source_type?: ChurchMediaSourceType;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(1000)
  external_url?: string | null;

  @ApiIdProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsIdString()
  file_id?: string | null;
}

export class ChurchMediaDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty({ enum: ChurchMediaType })
  media_type!: ChurchMediaType;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({ example: '2026-08-03' })
  service_date!: string;

  @ApiProperty({ enum: ChurchMediaSourceType })
  source_type!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  external_url!: string | null;

  @ApiIdProperty({ nullable: true })
  file_id!: string | null;

  @ApiIdProperty()
  created_by_user_id!: string;
}

export class PageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class ChurchMediaListResponseDto {
  @ApiProperty({ type: [ChurchMediaDto] })
  items!: ChurchMediaDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

export class DeleteChurchMediaResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
