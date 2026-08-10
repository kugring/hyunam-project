import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PracticeAnnotationType, PracticeRenderType, PracticeRoomStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, MaxLength, Min, ValidateIf } from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class PracticeRoomIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class OpenPracticeRoomBodyDto {
  @ApiIdProperty({ description: '연습할 콘티. 이 값으로 팀과 권한을 유도한다' })
  @IsIdString()
  set_list_id!: string;
}

export class PracticeRoomItemDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  cue_id!: string;

  @ApiIdProperty({ nullable: true })
  current_version_id!: string | null;

  @ApiProperty()
  title_snapshot!: string;

  @ApiProperty({ nullable: true, type: String })
  artist_snapshot!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ nullable: true, type: String })
  performance_key!: string | null;

  @ApiProperty({ nullable: true, type: String })
  item_note!: string | null;

  @ApiIdProperty({ nullable: true, description: '악보 바이트는 /files/:id/download' })
  source_file_id!: string | null;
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

export class PracticeAnnotationDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  page_number!: number;

  @ApiProperty({ enum: PracticeAnnotationType })
  annotation_type!: PracticeAnnotationType;

  @ApiIdProperty()
  author_user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  author_name!: string | null;

  @ApiProperty()
  color!: string;

  @ApiProperty({
    nullable: true,
    type: Object,
    description: 'STROKE의 정규화 0~1 좌표 배열. NOTE는 비어 있다',
  })
  path!: unknown;

  @ApiProperty({ nullable: true, type: String, description: 'NOTE 위치. 소수 문자열' })
  x!: string | null;

  @ApiProperty({ nullable: true, type: String })
  y!: string | null;

  @ApiProperty({ nullable: true, type: String })
  text!: string | null;

  @ApiProperty({ description: 'ISO 8601' })
  created_at!: string;
}

export class PracticeAnnotationListResponseDto {
  @ApiProperty({ type: [PracticeAnnotationDto] })
  items!: PracticeAnnotationDto[];
}

export class PracticeAnnotationNoteDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  text!: string;
}

export class UpdateAnnotationNoteBodyDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  text!: string;
}

export class PracticeRoomItemIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  itemId!: string;
}

export class PracticeCommentIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class CreateManualVersionBodyDto {
  @ApiIdProperty({ description: '지금 보고 있는 버전. 다르면 409' })
  @IsIdString()
  expected_current_version_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  performance_key?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  item_note?: string | null;

  /*
   * BIGINT라 `@ApiPropertyOptional`이 아니라 `@ApiIdProperty`를 쓴다 — 전자는 pattern이
   * 빠져서 생성된 클라이언트 타입이 이 필드를 자유 문자열로 본다. 검사는 IsIdString이
   * 하고 있어 런타임은 멀쩡한데 계약만 어긋나는, 눈에 안 띄는 종류다.
   */
  @ApiIdProperty({ required: false, nullable: true, description: '바꿔 끼울 악보 파일' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsIdString()
  source_file_id?: string | null;
}

export class CreateManualVersionResponseDto {
  @ApiIdProperty()
  practice_item_version_id!: string;
}

export class PracticeCommentDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  practice_room_item_id!: string;

  @ApiIdProperty()
  author_user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  author_name!: string | null;

  @ApiProperty()
  content!: string;

  @ApiProperty({ description: 'ISO 8601' })
  created_at!: string;
}

export class PracticeCommentListResponseDto {
  @ApiProperty({ type: [PracticeCommentDto] })
  items!: PracticeCommentDto[];
}

export class CreatePracticeCommentBodyDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  content!: string;
}

export class PracticeRenderDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty({ description: '합성 결과. 바이트는 /files/:id/download' })
  file_id!: string;

  @ApiProperty({ enum: PracticeRenderType })
  render_type!: PracticeRenderType;

  @ApiIdProperty({ nullable: true })
  requested_by_user_id!: string | null;

  @ApiProperty({ description: 'ISO 8601' })
  created_at!: string;
}

export class PracticeRenderListResponseDto {
  @ApiProperty({ type: [PracticeRenderDto] })
  items!: PracticeRenderDto[];
}

export class RequestRenderResponseDto {
  @ApiProperty({ description: '접수 여부. 파일은 합성 작업이 만든다' })
  accepted!: boolean;

  @ApiProperty({ enum: PracticeRenderType })
  render_type!: PracticeRenderType;
}

export class PracticeSetListChangeDto {
  @ApiProperty({
    enum: ['ADDED', 'REMOVED', 'CHANGED'],
    description: '원본에만 있음 · 방에만 있음 · 요약이 달라짐',
  })
  kind!: 'ADDED' | 'REMOVED' | 'CHANGED';

  @ApiIdProperty()
  cue_id!: string;

  @ApiIdProperty({ nullable: true, description: 'ADDED에는 아직 항목이 없다' })
  practice_room_item_id!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty({ nullable: true, type: String })
  artist!: string | null;
}

export class PracticeSetListChangeListResponseDto {
  @ApiIdProperty()
  practice_room_id!: string;

  @ApiProperty({ type: [PracticeSetListChangeDto] })
  changes!: PracticeSetListChangeDto[];

  @ApiProperty({ description: '가져오기가 요구하는 값. 그 사이 또 바뀌면 409' })
  expected_change_count!: number;
}

export class ImportSetListChangesBodyDto {
  @ApiProperty({ description: '미리보기에서 본 변경 개수. 어긋나면 409' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expected_change_count!: number;
}

export class ImportSetListChangesResponseDto {
  @ApiProperty({ description: '실제로 반영한 변경 개수' })
  applied!: number;
}

export class PracticeRoomDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  set_list_id!: string;

  @ApiProperty({ enum: PracticeRoomStatus })
  status!: PracticeRoomStatus;

  @ApiProperty({ description: 'ISO 8601' })
  opened_at!: string;

  @ApiProperty({ nullable: true, type: String })
  closed_at!: string | null;

  @ApiProperty({ type: [PracticeRoomItemDto] })
  items!: PracticeRoomItemDto[];
}
