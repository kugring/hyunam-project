import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class OtherIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class OtherMemberIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;

  @ApiIdProperty()
  @IsIdString()
  memberId!: string;
}

export class ListOthersQueryDto {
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

export class CreateOtherBodyDto {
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

export class PatchOtherBodyDto {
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

export class CreateOtherMemberBodyDto {
  @ApiIdProperty()
  @IsIdString()
  user_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  role?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_leader?: boolean;
}

export class OtherDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  team_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;
}

export class OtherPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class OtherListResponseDto {
  @ApiProperty({ type: [OtherDto] })
  items!: OtherDto[];

  @ApiProperty({ type: OtherPageInfoDto })
  page_info!: OtherPageInfoDto;
}

export class OtherMemberDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  role!: string | null;

  @ApiProperty()
  is_leader!: boolean;
}

export class OtherMemberListResponseDto {
  @ApiProperty({ type: [OtherMemberDto] })
  items!: OtherMemberDto[];

  @ApiProperty({ type: OtherPageInfoDto })
  page_info!: OtherPageInfoDto;
}

export class DeleteOtherResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeleteOtherMemberResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
