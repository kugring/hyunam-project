import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CueExitType, CueKind, MomentType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class SetListIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  setlistId!: string;
}

export class CueIdParamDto extends SetListIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  cueId!: string;
}

export class PatchSetListBodyDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  note?: string | null;
}

export class CopySetListBodyDto {
  @ApiIdProperty({ nullable: true, description: '비우면 새 템플릿', required: false })
  @IsOptional()
  @IsIdString()
  praise_id?: string | null;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;
}

/** 곡 Cue. `kind=TRACK`이며 `song_id`가 필수다. */
export class AddTrackCueBodyDto {
  @ApiIdProperty()
  @IsIdString()
  song_id!: string;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  rendition_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  performance_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number, minimum: 1, maximum: 36000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36_000)
  duration_seconds?: number | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  note?: string | null;
}

/** 멘트·기도·나눔·말씀·구역. `kind=MOMENT`이며 곡 필드를 비운다. */
export class AddMomentCueBodyDto {
  @ApiProperty({ enum: MomentType })
  @IsEnum(MomentType)
  moment_type!: MomentType;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  content?: string | null;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  assigned_user_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number, minimum: 1, maximum: 36000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(36_000)
  duration_seconds?: number | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  note?: string | null;
}

export class SetCueExitBodyDto {
  @ApiProperty({ enum: CueExitType })
  @IsEnum(CueExitType)
  exit_type!: CueExitType;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  exit_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  exit_note?: string | null;
}

/**
 * 일괄 재배열. 개별 `sort_order` PATCH는 없다 —
 * 두 칸을 맞바꾸면 중간 상태에서 활성 유일 제약이 터진다.
 */
export class ReorderCuesBodyDto {
  @ApiProperty({ type: [String], description: '활성 Cue 전체를 새 순서대로' })
  @IsArray()
  @ArrayMinSize(0)
  @IsIdString({ each: true })
  ordered_ids!: string[];

  @ApiProperty({ description: '보낸 시점의 활성 Cue 개수. 어긋나면 409' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expected_item_count!: number;
}

export class TrackStepDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  sort_order!: number;

  @ApiIdProperty({ nullable: true })
  part_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  part_code!: string | null;

  @ApiProperty({ nullable: true, type: String })
  label!: string | null;

  @ApiProperty()
  repeat_count!: number;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;
}

export class CueDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ enum: CueKind })
  kind!: CueKind;

  @ApiIdProperty({ nullable: true })
  song_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  song_title!: string | null;

  @ApiIdProperty({ nullable: true })
  rendition_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  rendition_artist!: string | null;

  @ApiProperty({ nullable: true, type: String })
  performance_key!: string | null;

  @ApiProperty({ nullable: true, type: String })
  moment_type!: string | null;

  @ApiProperty({ nullable: true, type: String })
  content!: string | null;

  @ApiIdProperty({ nullable: true })
  assigned_user_id!: string | null;

  @ApiProperty()
  exit_type!: string;

  @ApiProperty({ nullable: true, type: String })
  exit_key!: string | null;

  @ApiProperty({ nullable: true, type: String })
  exit_note!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  duration_seconds!: number | null;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;

  @ApiProperty({ type: [TrackStepDto] })
  track_steps!: TrackStepDto[];
}

export class SetListDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty({ nullable: true, description: 'NULL이면 재사용 템플릿' })
  praise_id!: string | null;

  @ApiIdProperty()
  worship_team_id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;

  @ApiIdProperty({
    nullable: true,
    description: '지금 열려 있는 연습방. 없으면 NULL이고 인도자가 열 수 있다',
  })
  open_practice_room_id!: string | null;

  @ApiProperty({ type: [CueDto] })
  cues!: CueDto[];

  @ApiProperty({ description: '저장하지 않고 활성 Cue 합산으로 파생' })
  total_duration_seconds!: number;

  @ApiProperty({ description: '소요시간 미정 Cue 개수' })
  duration_unknown_count!: number;
}

export class SetListTemplateDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;
}

export class SetListTemplateListResponseDto {
  @ApiProperty({ type: [SetListTemplateDto] })
  items!: SetListTemplateDto[];
}

export class TrackStepIdParamDto extends CueIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  stepId!: string;
}

/** 진행 한 줄. 구간(`part_id`)이나 직접 쓴 라벨 중 하나는 있어야 한다. */
export class AddTrackStepBodyDto {
  @ApiIdProperty({ nullable: true, required: false, description: '곡 구간. 없으면 label 필수' })
  @IsOptional()
  @IsIdString()
  part_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string | null;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 99, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  repeat_count?: number;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  note?: string | null;
}

export class PatchTrackStepBodyDto extends AddTrackStepBodyDto {}

export class ReorderTrackStepsBodyDto {
  @ApiProperty({ type: [String], description: '바꾼 순서의 전체 TrackStep id' })
  @IsArray()
  @IsIdString({ each: true })
  ordered_ids!: string[];

  @ApiProperty({ description: '보낸 시점의 활성 줄 개수. 어긋나면 409' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expected_item_count!: number;
}
