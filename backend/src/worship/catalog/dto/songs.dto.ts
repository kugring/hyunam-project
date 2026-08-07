import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export const SONG_LIST_STATUSES = ['ACTIVE', 'ARCHIVED'] as const;
export type SongListStatus = (typeof SONG_LIST_STATUSES)[number];

export class SongIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListSongsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: SONG_LIST_STATUSES, default: 'ACTIVE' })
  @IsOptional()
  @IsIn([...SONG_LIST_STATUSES])
  status?: SongListStatus;

  @ApiPropertyOptional({ description: '단일 태그. tags JSON 배열 포함 여부' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  tag?: string;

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

export class CreateSongBodyDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  artist?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  default_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tags?: string[] | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class PatchSongBodyDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  artist?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  default_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tags?: string[] | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class SongDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  artist!: string | null;

  @ApiProperty({ nullable: true, type: String })
  default_key!: string | null;

  @ApiProperty({ nullable: true, type: [String] })
  tags!: string[] | null;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;

  @ApiProperty({ nullable: true, type: String, description: '보관 시각 ISO. 활성이면 null' })
  deleted_at!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description: '마지막 편성일 YYYY-MM-DD. 없으면 null',
  })
  last_scheduled_at!: string | null;

  @ApiProperty({ type: Number, description: '활성 찬양 콘티 항목에서 쓰인 횟수' })
  setlist_use_count!: number;
}

export class SongPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class SongListResponseDto {
  @ApiProperty({ type: [SongDto] })
  items!: SongDto[];

  @ApiProperty({ type: SongPageInfoDto })
  page_info!: SongPageInfoDto;
}

export class DeleteSongResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
