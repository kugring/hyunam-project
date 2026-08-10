import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartCode, TagKind } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class SongIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  songId!: string;
}

export class SongAliasIdParamDto extends SongIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  aliasId!: string;
}

export class RenditionIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  renditionId!: string;
}

export class ListSongsQueryDto {
  @ApiPropertyOptional({ description: '대표 제목·별칭·아티스트 부분일치' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'ARCHIVED'] })
  @IsOptional()
  @IsEnum(['ACTIVE', 'ARCHIVED'] as unknown as object)
  status?: 'ACTIVE' | 'ARCHIVED';

  @ApiPropertyOptional({ type: [String], description: '여러 개면 AND' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tag?: string[];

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

export class ListTagsQueryDto {
  @ApiPropertyOptional({ enum: TagKind })
  @IsOptional()
  @IsEnum(TagKind)
  kind?: TagKind;
}

export class CreateSongBodyDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  primary_title!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  note?: string | null;

  @ApiPropertyOptional({ type: [String], description: '같은 곡의 다른 제목' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];
}

export class PatchSongBodyDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  primary_title?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  note?: string | null;
}

export class AddSongAliasBodyDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;
}

export class SongTagBodyDto {
  @ApiProperty({ maxLength: 60 })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name!: string;

  @ApiProperty({ enum: TagKind })
  @IsEnum(TagKind)
  kind!: TagKind;
}

export class ReplaceSongTagsBodyDto {
  @ApiProperty({ type: [SongTagBodyDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SongTagBodyDto)
  tags!: SongTagBodyDto[];
}

export class CreateRenditionBodyDto {
  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  artist?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20, description: '원곡 키' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  original_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number, minimum: 1, maximum: 36000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36_000)
  duration_seconds?: number | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  youtube_url?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  source_note?: string | null;

  @ApiPropertyOptional({ description: '팀의 기본 참고본. 한 곡에 최대 하나' })
  @IsOptional()
  @IsBoolean()
  is_primary?: boolean;
}

export class AddRenditionScoreBodyDto {
  @ApiIdProperty()
  @IsIdString()
  file_id!: string;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    maxLength: 20,
    description: '이 악보 파일의 코드 키. 출처본 원키와 별개다',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number, minimum: 1, maximum: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  page_count?: number | null;
}

export class PartBodyDto {
  @ApiProperty({ enum: PartCode })
  @IsEnum(PartCode)
  code!: PartCode;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  label?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}

export class ReplacePartsBodyDto {
  @ApiProperty({ type: [PartBodyDto], description: '배열 순서가 곧 진행 순서' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PartBodyDto)
  parts!: PartBodyDto[];
}

export class SongListItemDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  primary_title!: string;

  @ApiProperty({ nullable: true, type: String, description: '검색어가 걸린 별칭' })
  matched_alias!: string | null;

  @ApiProperty({ nullable: true, type: String })
  primary_artist!: string | null;

  @ApiProperty({ type: [String] })
  tags!: string[];
}

export class SongUsageDto {
  @ApiIdProperty()
  praise_id!: string;

  @ApiProperty()
  praise_title!: string;

  @ApiProperty({ description: 'ISO 8601' })
  scheduled_at!: string;

  @ApiProperty({ nullable: true, type: String })
  theme!: string | null;

  @ApiProperty({ nullable: true, type: String })
  scripture_reference!: string | null;

  @ApiProperty({ nullable: true, type: String })
  performance_key!: string | null;
}

export class SongUsageListResponseDto {
  @ApiProperty({ type: [SongUsageDto] })
  items!: SongUsageDto[];
}

export class TagDto {
  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: TagKind })
  kind!: TagKind;
}

export class TagListResponseDto {
  @ApiProperty({ type: [TagDto] })
  items!: TagDto[];
}
