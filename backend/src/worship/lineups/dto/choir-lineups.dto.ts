import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChoirVoicePart, LineupStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class ChoirIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ChoirLineupIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ChoirLineupAssignmentIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListChoirLineupsQueryDto {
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

export class CreateChoirLineupBodyDto {
  @ApiProperty({ description: 'YYYY-MM-DD' })
  @IsString()
  @Matches(DATE_ONLY)
  service_date!: string;

  @ApiPropertyOptional({ enum: LineupStatus })
  @IsOptional()
  @IsEnum(LineupStatus)
  status?: LineupStatus;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  service_occurrence_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class PatchChoirLineupBodyDto {
  @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY)
  service_date?: string;

  @ApiPropertyOptional({ enum: LineupStatus })
  @IsOptional()
  @IsEnum(LineupStatus)
  status?: LineupStatus;

  @ApiIdProperty({ nullable: true, required: false })
  @IsOptional()
  @IsIdString()
  service_occurrence_id?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string | null;
}

export class CreateChoirLineupAssignmentBodyDto {
  @ApiIdProperty()
  @IsIdString()
  user_id!: string;

  @ApiProperty({ enum: ChoirVoicePart })
  @IsEnum(ChoirVoicePart)
  voice_part!: ChoirVoicePart;
}

export class PatchChoirLineupAssignmentBodyDto {
  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  user_id?: string;

  @ApiPropertyOptional({ enum: ChoirVoicePart })
  @IsOptional()
  @IsEnum(ChoirVoicePart)
  voice_part?: ChoirVoicePart;
}

export class ChoirLineupAssignmentDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty({ enum: ChoirVoicePart })
  voice_part!: ChoirVoicePart;
}

export class ChoirLineupDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  choir_id!: string;

  @ApiIdProperty({ nullable: true })
  service_occurrence_id!: string | null;

  @ApiProperty()
  service_date!: string;

  @ApiProperty({ enum: LineupStatus })
  status!: LineupStatus;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;

  @ApiIdProperty()
  created_by_user_id!: string;

  @ApiPropertyOptional({ type: [ChoirLineupAssignmentDto] })
  assignments?: ChoirLineupAssignmentDto[];
}

export class ChoirLineupPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class ChoirLineupListResponseDto {
  @ApiProperty({ type: [ChoirLineupDto] })
  items!: ChoirLineupDto[];

  @ApiProperty({ type: ChoirLineupPageInfoDto })
  page_info!: ChoirLineupPageInfoDto;
}

export class DeleteChoirLineupResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeleteChoirLineupAssignmentResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
