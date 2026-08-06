import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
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

  @ApiPropertyOptional({ nullable: true })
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

  @ApiPropertyOptional({ nullable: true })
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

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  score_file_id?: string | null;

  @ApiPropertyOptional({ nullable: true })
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

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  score_file_id?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class ChoirSetlistPieceDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  sort_order!: number;

  @ApiIdProperty({ nullable: true })
  score_file_id!: string | null;

  @ApiProperty({ nullable: true })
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

  @ApiProperty({ nullable: true })
  note!: string | null;

  @ApiIdProperty()
  created_by_user_id!: string;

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
