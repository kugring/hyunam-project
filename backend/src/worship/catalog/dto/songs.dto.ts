import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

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

  @ApiPropertyOptional({ nullable: true, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  artist?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 20 })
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

  @ApiPropertyOptional({ nullable: true })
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

  @ApiPropertyOptional({ nullable: true, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  artist?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 20 })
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

  @ApiPropertyOptional({ nullable: true })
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

  @ApiProperty({ nullable: true })
  artist!: string | null;

  @ApiProperty({ nullable: true })
  default_key!: string | null;

  @ApiProperty({ nullable: true, type: [String] })
  tags!: string[] | null;

  @ApiProperty({ nullable: true })
  note!: string | null;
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
