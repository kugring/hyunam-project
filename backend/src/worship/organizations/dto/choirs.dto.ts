import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChoirVoicePart } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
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

export class ChoirIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ChoirMemberIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;

  @ApiIdProperty()
  @IsIdString()
  memberId!: string;
}

export class ListChoirsQueryDto {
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

export class CreateChoirBodyDto {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;
}

export class PatchChoirBodyDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;
}

export class CreateChoirMemberBodyDto {
  @ApiIdProperty()
  @IsIdString()
  user_id!: string;

  @ApiProperty({ enum: ChoirVoicePart })
  @IsEnum(ChoirVoicePart)
  voice_part!: ChoirVoicePart;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_conductor?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_accompanist?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_leader?: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsDateString()
  joined_at?: string | null;
}

export class ChoirDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  team_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;
}

export class ChoirPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class ChoirListResponseDto {
  @ApiProperty({ type: [ChoirDto] })
  items!: ChoirDto[];

  @ApiProperty({ type: ChoirPageInfoDto })
  page_info!: ChoirPageInfoDto;
}

export class ChoirMemberDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty({ enum: ChoirVoicePart })
  voice_part!: ChoirVoicePart;

  @ApiProperty()
  is_conductor!: boolean;

  @ApiProperty()
  is_accompanist!: boolean;

  @ApiProperty()
  is_leader!: boolean;

  @ApiProperty({ nullable: true, type: String })
  joined_at!: string | null;
}

export class ChoirMemberListResponseDto {
  @ApiProperty({ type: [ChoirMemberDto] })
  items!: ChoirMemberDto[];

  @ApiProperty({ type: ChoirPageInfoDto })
  page_info!: ChoirPageInfoDto;
}

export class DeleteChoirResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeleteChoirMemberResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
