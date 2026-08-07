import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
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

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class ChoirIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ChoirSetlistIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ChoirSetlistPieceIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListChoirSetlistsQueryDto {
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

export class CreateChoirSetlistBodyDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: 'YYYY-MM-DD' })
  @IsString()
  @Matches(DATE_ONLY)
  service_date!: string;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  service_occurrence_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class PatchChoirSetlistBodyDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY)
  service_date?: string;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  service_occurrence_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class CreateChoirSetlistPieceBodyDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  sort_order!: number;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 36_000, type: Number })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36_000)
  duration_seconds?: number | null;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  score_file_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class PatchChoirSetlistPieceBodyDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sort_order?: number;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 36_000, type: Number })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36_000)
  duration_seconds?: number | null;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  score_file_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class ReorderChoirSetlistPiecesBodyDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsIdString({ each: true })
  ordered_ids!: string[];

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expected_item_count!: number;
}

export class ChoirSetlistPieceDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ nullable: true, type: Number })
  duration_seconds!: number | null;

  @ApiIdProperty({ nullable: true })
  score_file_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;
}

export class ChoirSetlistDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  choir_id!: string;

  @ApiIdProperty({ nullable: true })
  service_occurrence_id!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  service_date!: string;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;

  @ApiIdProperty()
  created_by_user_id!: string;

  @ApiPropertyOptional({ type: Number, description: '상세만. 활성 곡목 duration 합' })
  total_duration_seconds?: number;

  @ApiPropertyOptional({ type: Number, description: '상세만. duration 미정 활성 곡목 수' })
  duration_unknown_count?: number;

  @ApiPropertyOptional({ type: [ChoirSetlistPieceDto] })
  pieces?: ChoirSetlistPieceDto[];
}

export class ChoirSetlistPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class ChoirSetlistListResponseDto {
  @ApiProperty({ type: [ChoirSetlistDto] })
  items!: ChoirSetlistDto[];

  @ApiProperty({ type: ChoirSetlistPageInfoDto })
  page_info!: ChoirSetlistPageInfoDto;
}

export class DeleteChoirSetlistResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeleteChoirSetlistPieceResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
