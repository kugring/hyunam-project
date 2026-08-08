import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class PraiseIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  praiseId!: string;
}

export class PraiseCommentIdParamDto extends PraiseIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  commentId!: string;
}

export class ListPraisesQueryDto {
  @ApiPropertyOptional({ description: '이 시각 이후 (ISO 8601)' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: '이 시각 미만 (ISO 8601)' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class CreatePraiseBodyDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: '날짜와 시각 (ISO 8601)' })
  @IsISO8601()
  scheduled_at!: string;
}

export class PatchPraiseBodyDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ description: '날짜와 시각 (ISO 8601)' })
  @IsOptional()
  @IsISO8601()
  scheduled_at?: string;
}

/** 주제·말씀은 인도자와 직책 레벨 90+가 함께 쓴다. */
export class SetPraiseWordBodyDto {
  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  theme?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  scripture_reference?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  sermon_note?: string | null;
}

export class CreatePraiseCommentBodyDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content!: string;

  @ApiPropertyOptional({ nullable: true, type: String, description: '곡을 콕 집어 추천할 때' })
  @IsOptional()
  @IsIdString()
  song_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, description: '답글 대상' })
  @IsOptional()
  @IsIdString()
  parent_id?: string | null;
}

export class PatchPraiseCommentBodyDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content!: string;
}

export class PraiseDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  worship_team_id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ description: 'ISO 8601' })
  scheduled_at!: string;

  @ApiProperty({ nullable: true, type: String })
  theme!: string | null;

  @ApiProperty({ nullable: true, type: String })
  scripture_reference!: string | null;

  @ApiProperty({ nullable: true, type: String })
  sermon_note!: string | null;

  @ApiProperty({ nullable: true, type: String })
  word_set_by_user_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  word_set_at!: string | null;
}

export class PraiseListResponseDto {
  @ApiProperty({ type: [PraiseDto] })
  items!: PraiseDto[];
}

export class PraiseCommentDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  author_user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  author_name!: string | null;

  @ApiProperty()
  content!: string;

  @ApiProperty({ nullable: true, type: String })
  song_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  song_title!: string | null;

  @ApiProperty({ nullable: true, type: String })
  parent_id!: string | null;

  @ApiProperty({ description: 'ISO 8601' })
  created_at!: string;
}

export class PraiseCommentListResponseDto {
  @ApiProperty({ type: [PraiseCommentDto] })
  items!: PraiseCommentDto[];
}
