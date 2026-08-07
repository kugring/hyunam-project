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

export class PraiseIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PraiseSetlistIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PraiseSetlistItemIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListPraiseSetlistsQueryDto {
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

export class CreatePraiseSetlistBodyDto {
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

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  scripture_reference?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  theme?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  leader_note?: string | null;
}

export class PatchPraiseSetlistBodyDto {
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

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  scripture_reference?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  theme?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  leader_note?: string | null;
}

export class CreatePraiseSetlistItemBodyDto {
  @ApiIdProperty()
  @IsIdString()
  song_id!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  sort_order!: number;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  performance_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tempo_note?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  repeat_note?: string | null;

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
  source_score_file_id?: string | null;
}

export class PatchPraiseSetlistItemBodyDto {
  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  song_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sort_order?: number;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  performance_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tempo_note?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  repeat_note?: string | null;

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
  source_score_file_id?: string | null;
}

export class ReorderPraiseSetlistItemsBodyDto {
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

export class PraiseSetlistItemDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  song_id!: string;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ nullable: true, type: String })
  performance_key!: string | null;

  @ApiProperty({ nullable: true, type: String })
  tempo_note!: string | null;

  @ApiProperty({ nullable: true, type: String })
  repeat_note!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  duration_seconds!: number | null;

  @ApiIdProperty({ nullable: true })
  source_score_file_id!: string | null;
}

export class PraiseSetlistDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  praise_id!: string;

  @ApiIdProperty({ nullable: true })
  service_occurrence_id!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  service_date!: string;

  @ApiProperty({ nullable: true, type: String })
  scripture_reference!: string | null;

  @ApiProperty({ nullable: true, type: String })
  theme!: string | null;

  @ApiProperty({ nullable: true, type: String })
  leader_note!: string | null;

  @ApiIdProperty()
  created_by_user_id!: string;

  @ApiPropertyOptional({ type: Number, description: '상세만. 활성 항목 duration 합' })
  total_duration_seconds?: number;

  @ApiPropertyOptional({ type: Number, description: '상세만. duration 미정 활성 항목 수' })
  duration_unknown_count?: number;

  @ApiPropertyOptional({ type: [PraiseSetlistItemDto] })
  items?: PraiseSetlistItemDto[];
}

export class PraiseSetlistPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class PraiseSetlistListResponseDto {
  @ApiProperty({ type: [PraiseSetlistDto] })
  items!: PraiseSetlistDto[];

  @ApiProperty({ type: PraiseSetlistPageInfoDto })
  page_info!: PraiseSetlistPageInfoDto;
}

export class DeletePraiseSetlistResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeletePraiseSetlistItemResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
