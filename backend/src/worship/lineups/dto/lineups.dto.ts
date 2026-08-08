import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AvailabilityStatus, LineupStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class LineupIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  lineupId!: string;
}

export class LineupSlotIdParamDto extends LineupIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  slotId!: string;
}

export class PatchLineupBodyDto {
  @ApiPropertyOptional({ enum: LineupStatus, description: '양방향 전이. 확정은 잠금이 아니다' })
  @IsOptional()
  @IsEnum(LineupStatus)
  status?: LineupStatus;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  note?: string | null;
}

export class AddLineupSlotBodyDto {
  @ApiIdProperty()
  @IsIdString()
  session_role_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String, description: '비우면 아직 미정' })
  @IsOptional()
  @IsIdString()
  user_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}

export class AssignLineupSlotBodyDto {
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'null이면 다시 미정으로 되돌린다',
  })
  @IsOptional()
  @IsIdString()
  user_id!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}

export class AvailabilityMonthQueryDto {
  @ApiProperty({ minimum: 2000, maximum: 2100 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @ApiProperty({ minimum: 1, maximum: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;
}

export class AvailabilityEntryBodyDto {
  @ApiProperty({ description: 'YYYY-MM-DD (Asia/Seoul 기준 날짜)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @ApiProperty({ enum: AvailabilityStatus })
  @IsEnum(AvailabilityStatus)
  status!: AvailabilityStatus;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}

/** 월 단위 통째 교체. 빈 배열을 보내면 그 달을 비운다. */
export class ReplaceMonthAvailabilityBodyDto {
  @ApiProperty({ minimum: 2000, maximum: 2100 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @ApiProperty({ minimum: 1, maximum: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @ApiProperty({ type: [AvailabilityEntryBodyDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AvailabilityEntryBodyDto)
  entries!: AvailabilityEntryBodyDto[];
}

export class LineupSlotDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  session_role_id!: string;

  @ApiProperty()
  session_role_name!: string;

  @ApiProperty({ nullable: true, type: String, description: 'null이면 아직 미정' })
  user_id!: string | null;

  @ApiProperty({ nullable: true, type: String })
  user_name!: string | null;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;

  @ApiProperty({
    enum: AvailabilityStatus,
    nullable: true,
    description: '경고 대상일 때만. AVAILABLE·미입력은 null',
  })
  availability_status!: AvailabilityStatus | null;

  @ApiProperty({ nullable: true, type: String })
  availability_note!: string | null;
}

export class LineupDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  praise_id!: string;

  @ApiProperty({ enum: LineupStatus })
  status!: LineupStatus;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;

  @ApiProperty({ type: [LineupSlotDto] })
  slots!: LineupSlotDto[];

  @ApiProperty({ description: '사람이 안 정해진 자리 수' })
  unassigned_count!: number;
}

export class AvailabilityDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  user_name!: string | null;

  @ApiProperty({ description: 'YYYY-MM-DD' })
  target_date!: string;

  @ApiProperty({ enum: AvailabilityStatus })
  status!: AvailabilityStatus;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;
}

export class AvailabilityListResponseDto {
  @ApiProperty({ type: [AvailabilityDto] })
  items!: AvailabilityDto[];
}
