import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DepartmentCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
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

export class DepartmentIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class DepartmentMemberIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;

  @ApiIdProperty()
  @IsIdString()
  memberId!: string;
}

export class ListDepartmentsQueryDto {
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

export class CreateDepartmentBodyDto {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @ApiProperty({ enum: DepartmentCategory })
  @IsEnum(DepartmentCategory)
  category!: DepartmentCategory;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  contact?: string | null;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  sort_order!: number;
}

export class PatchDepartmentBodyDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ enum: DepartmentCategory })
  @IsOptional()
  @IsEnum(DepartmentCategory)
  category?: DepartmentCategory;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  contact?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sort_order?: number;
}

export class CreateDepartmentMemberBodyDto {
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

export class DepartmentDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  team_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: DepartmentCategory })
  category!: DepartmentCategory;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({ nullable: true, type: String })
  contact!: string | null;

  @ApiProperty()
  sort_order!: number;
}

export class DepartmentPageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class DepartmentListResponseDto {
  @ApiProperty({ type: [DepartmentDto] })
  items!: DepartmentDto[];

  @ApiProperty({ type: DepartmentPageInfoDto })
  page_info!: DepartmentPageInfoDto;
}

export class DepartmentMemberDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  role!: string | null;

  @ApiProperty()
  is_leader!: boolean;
}

export class DepartmentMemberListResponseDto {
  @ApiProperty({ type: [DepartmentMemberDto] })
  items!: DepartmentMemberDto[];

  @ApiProperty({ type: DepartmentPageInfoDto })
  page_info!: DepartmentPageInfoDto;
}

export class DeleteDepartmentResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class DeleteDepartmentMemberResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
