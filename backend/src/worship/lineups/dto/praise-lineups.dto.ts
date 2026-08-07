import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LineupStatus } from '@prisma/client';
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
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class PraiseIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PraiseLineupIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PraiseLineupAssignmentIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListPraiseLineupsQueryDto {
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

export class CreatePraiseLineupBodyDto {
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

export class PatchPraiseLineupBodyDto {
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

export class CreatePraiseLineupAssignmentBodyDto {
  @ApiIdProperty()
  @IsIdString()
  user_id!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  part!: string;
}

export class PatchPraiseLineupAssignmentBodyDto {
  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  user_id?: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  part?: string;
}

export class PraiseLineupAssignmentDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty()
  part!: string;
}

export class PraiseLineupDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  praise_id!: string;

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

  @ApiPropertyOptional({ type: [PraiseLineupAssignmentDto] })
  assignments?: PraiseLineupAssignmentDto[];
}

export class PraiseLineupPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class PraiseLineupListResponseDto {
  @ApiProperty({ type: [PraiseLineupDto] })
  items!: PraiseLineupDto[];

  @ApiProperty({ type: PraiseLineupPageInfoDto })
  page_info!: PraiseLineupPageInfoDto;
}

export class DeletePraiseLineupResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeletePraiseLineupAssignmentResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
