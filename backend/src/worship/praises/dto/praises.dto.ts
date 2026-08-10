import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AvailabilityStatus, LineupStatus } from '@prisma/client';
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

  @ApiIdProperty({ nullable: true, description: '곡을 콕 집어 추천할 때', required: false })
  @IsOptional()
  @IsIdString()
  song_id?: string | null;

  @ApiIdProperty({ nullable: true, description: '답글 대상', required: false })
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

  @ApiIdProperty({ nullable: true })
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

  @ApiIdProperty({ nullable: true })
  song_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  song_title!: string | null;

  @ApiIdProperty({ nullable: true })
  parent_id!: string | null;

  @ApiProperty({ description: 'ISO 8601' })
  created_at!: string;
}

export class PraiseCommentListResponseDto {
  @ApiProperty({ type: [PraiseCommentDto] })
  items!: PraiseCommentDto[];
}

export class MyAssignmentSlotDto {
  @ApiProperty()
  session_role_name!: string;

  @ApiIdProperty({ nullable: true })
  user_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  user_name!: string | null;

  @ApiProperty({ enum: AvailabilityStatus, nullable: true })
  availability_status!: AvailabilityStatus | null;

  @ApiProperty({ nullable: true, type: String })
  availability_note!: string | null;
}

export class MyAssignmentDto {
  @ApiIdProperty()
  praise_id!: string;

  @ApiIdProperty()
  worship_team_id!: string;

  @ApiProperty()
  worship_team_name!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ description: 'ISO 8601' })
  scheduled_at!: string;

  @ApiProperty({ nullable: true, type: String })
  theme!: string | null;

  @ApiProperty({ nullable: true, type: String })
  scripture_reference!: string | null;

  @ApiIdProperty({ nullable: true, description: '콘티가 없으면 NULL' })
  set_list_id!: string | null;

  @ApiProperty()
  cue_count!: number;

  @ApiProperty({ enum: LineupStatus, nullable: true })
  lineup_status!: LineupStatus | null;

  @ApiProperty()
  unassigned_count!: number;

  @ApiProperty({ type: [String], description: '내가 맡은 자리' })
  my_roles!: string[];

  @ApiProperty({ type: [MyAssignmentSlotDto], description: '가용성이 걸린 자리만' })
  warning_slots!: MyAssignmentSlotDto[];
}

export class MyAssignmentListResponseDto {
  @ApiProperty({ type: [MyAssignmentDto] })
  items!: MyAssignmentDto[];
}
