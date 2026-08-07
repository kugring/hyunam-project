import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PracticeAnnotationType, PracticeRenderType, PracticeRoomStatus, PracticeVersionSource } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class PracticeRoomIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PracticeRoomItemIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  itemId!: string;
}

export class PracticeItemVersionIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PracticeAnnotationIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PreviousPracticeChoiceDto {
  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  praise_setlist_item_id?: string | null;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  choir_setlist_piece_id?: string | null;

  @ApiIdProperty()
  @IsIdString()
  previous_version_id!: string;
}

export class CreatePracticeRoomBodyDto {
  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  praise_setlist_id?: string | null;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  choir_setlist_id?: string | null;

  @ApiPropertyOptional({ type: [PreviousPracticeChoiceDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PreviousPracticeChoiceDto)
  previous_practice_choices?: PreviousPracticeChoiceDto[];
}

export class ImportSetlistChangesBodyDto {
  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expected_change_count!: number;
}

export class CreateManualEditVersionBodyDto {
  @ApiIdProperty()
  @IsIdString()
  expected_current_version_id!: string;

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

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  item_note?: string | null;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  source_file_id?: string | null;
}


export class PatchPracticeAnnotationBodyDto {
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page_number?: number;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  color?: string;

  @ApiPropertyOptional({ enum: PracticeAnnotationType })
  @IsOptional()
  @IsEnum(PracticeAnnotationType)
  annotation_type?: PracticeAnnotationType;

  @ApiPropertyOptional({ type: Object, nullable: true })
  @IsOptional()
  @IsObject()
  path?: Record<string, unknown>;

  @ApiPropertyOptional({ nullable: true, type: Number })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  x?: number;

  @ApiPropertyOptional({ nullable: true, type: Number })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  y?: number;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  text?: string;
}

export class PracticeItemVersionDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  practice_room_item_id!: string;

  @ApiIdProperty({ nullable: true })
  previous_version_id!: string | null;

  @ApiProperty({ enum: PracticeVersionSource })
  version_source!: PracticeVersionSource;

  @ApiProperty()
  version_number!: number;

  @ApiProperty()
  source_fingerprint!: string;

  @ApiIdProperty({ nullable: true })
  source_file_id!: string | null;

  @ApiProperty()
  title_snapshot!: string;

  @ApiProperty({ nullable: true, type: String })
  artist_snapshot!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ nullable: true, type: String })
  performance_key!: string | null;

  @ApiProperty({ nullable: true, type: String })
  tempo_note!: string | null;

  @ApiProperty({ nullable: true, type: String })
  repeat_note!: string | null;

  @ApiProperty({ nullable: true, type: String })
  item_note!: string | null;

  @ApiIdProperty()
  created_by_user_id!: string;
}

export class PracticeRenderDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  practice_item_version_id!: string;

  @ApiIdProperty()
  file_id!: string;

  @ApiProperty({ enum: PracticeRenderType })
  render_type!: PracticeRenderType;

  @ApiIdProperty({ nullable: true })
  requested_by_user_id!: string | null;
}

export class PracticeRoomItemDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty({ nullable: true })
  praise_setlist_item_id!: string | null;

  @ApiIdProperty({ nullable: true })
  choir_setlist_piece_id!: string | null;

  @ApiIdProperty({ nullable: true })
  current_version_id!: string | null;

  @ApiProperty({ type: PracticeItemVersionDto, nullable: true })
  current_version!: PracticeItemVersionDto | null;

  @ApiProperty({ type: [PracticeRenderDto] })
  renders!: PracticeRenderDto[];
}

export class PracticeParticipantDto {
  @ApiIdProperty()
  user_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  nickname!: string | null;
}

export class PracticeRoomDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  team_id!: string;

  @ApiIdProperty({ nullable: true })
  praise_setlist_id!: string | null;

  @ApiIdProperty({ nullable: true })
  choir_setlist_id!: string | null;

  @ApiProperty({ enum: PracticeRoomStatus })
  status!: PracticeRoomStatus;

  @ApiIdProperty()
  opened_by_user_id!: string;

  @ApiProperty()
  opened_at!: string;

  @ApiProperty({ nullable: true, type: String })
  closed_at!: string | null;

  @ApiProperty({ type: [PracticeRoomItemDto] })
  items!: PracticeRoomItemDto[];

  @ApiProperty({ type: [PracticeParticipantDto] })
  participants!: PracticeParticipantDto[];
}

export class PracticeSetlistChangeDto {
  @ApiProperty()
  change_type!: string;

  @ApiIdProperty({ nullable: true })
  practice_room_item_id!: string | null;

  @ApiIdProperty({ nullable: true })
  praise_setlist_item_id!: string | null;

  @ApiIdProperty({ nullable: true })
  choir_setlist_piece_id!: string | null;

  @ApiProperty()
  title!: string;
}

export class PracticeSetlistChangesResponseDto {
  @ApiProperty({ type: [PracticeSetlistChangeDto] })
  changes!: PracticeSetlistChangeDto[];

  @ApiProperty()
  expected_change_count!: number;
}

export class ImportSetlistChangesResponseDto {
  @ApiProperty()
  added!: number;

  @ApiProperty()
  removed!: number;

  @ApiProperty()
  restored!: number;

  @ApiProperty()
  changed!: number;
}

export class ClosePracticeRoomResponseDto {
  @ApiIdProperty()
  practice_room_id!: string;

  @ApiProperty()
  closed_at!: string;

  @ApiProperty()
  requested_final_count!: number;

  @ApiProperty()
  skipped_without_score_count!: number;
}

export class PracticeAnnotationDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  practice_item_version_id!: string;

  @ApiProperty()
  page_number!: number;

  @ApiProperty({ enum: PracticeAnnotationType })
  annotation_type!: PracticeAnnotationType;

  @ApiIdProperty()
  author_user_id!: string;

  @ApiProperty()
  color!: string;

  @ApiProperty({ nullable: true, type: Object })
  path!: Record<string, unknown> | null;

  @ApiProperty({ nullable: true, type: String })
  x!: string | null;

  @ApiProperty({ nullable: true, type: String })
  y!: string | null;

  @ApiProperty({ nullable: true, type: String })
  text!: string | null;
}

export class PracticeAnnotationListResponseDto {
  @ApiProperty({ type: [PracticeAnnotationDto] })
  items!: PracticeAnnotationDto[];
}

export class PracticeRenderListResponseDto {
  @ApiProperty({ type: [PracticeRenderDto] })
  items!: PracticeRenderDto[];
}

export class AcceptRenderResponseDto {
  @ApiProperty()
  accepted!: boolean;
}

export class DeletePracticeAnnotationResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
