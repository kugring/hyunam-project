import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class PraiseIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class PraiseMemberIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;

  @ApiIdProperty()
  @IsIdString()
  memberId!: string;
}

export class ListPraisesQueryDto {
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

export class CreatePraiseBodyDto {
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

export class PatchPraiseBodyDto {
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

export class CreatePraiseMemberBodyDto {
  @ApiIdProperty()
  @IsIdString()
  user_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  part?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_leader?: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsDateString()
  joined_at?: string | null;
}

export class PraiseDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  team_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;
}

export class PraisePageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class PraiseListResponseDto {
  @ApiProperty({ type: [PraiseDto] })
  items!: PraiseDto[];

  @ApiProperty({ type: PraisePageInfoDto })
  page_info!: PraisePageInfoDto;
}

export class PraiseMemberDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  part!: string | null;

  @ApiProperty()
  is_leader!: boolean;

  @ApiProperty({ nullable: true, type: String })
  joined_at!: string | null;
}

export class PraiseMemberListResponseDto {
  @ApiProperty({ type: [PraiseMemberDto] })
  items!: PraiseMemberDto[];

  @ApiProperty({ type: PraisePageInfoDto })
  page_info!: PraisePageInfoDto;
}

export class DeletePraiseResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeletePraiseMemberResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
