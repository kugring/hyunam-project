import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SessionRoleCategory } from '@prisma/client';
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

export class WorshipTeamIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class WorshipTeamMemberIdParamDto extends WorshipTeamIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  memberId!: string;
}

export class SessionRoleIdParamDto extends WorshipTeamIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  roleId!: string;
}

export class ListWorshipTeamsQueryDto {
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

export class CreateWorshipTeamBodyDto {
  @ApiProperty({ maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  description?: string | null;
}

export class PatchWorshipTeamBodyDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  description?: string | null;
}

export class CreateWorshipTeamMemberBodyDto {
  @ApiIdProperty()
  @IsIdString()
  user_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String, description: '기본 세션 역할 ID' })
  @IsOptional()
  @IsIdString()
  default_session_role_id?: string | null;

  @ApiPropertyOptional({ description: '인도자 여부' })
  @IsOptional()
  @IsBoolean()
  is_leader?: boolean;
}

export class CreateSessionRoleBodyDto {
  @ApiProperty({ maxLength: 80, description: '메인 건반 · 드럼 · 소프라노 · 지휘' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: SessionRoleCategory })
  @IsEnum(SessionRoleCategory)
  category!: SessionRoleCategory;
}

export class PatchSessionRoleBodyDto {
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: SessionRoleCategory })
  @IsOptional()
  @IsEnum(SessionRoleCategory)
  category?: SessionRoleCategory;
}

export class WorshipTeamDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  team_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;
}

export class WorshipTeamMemberDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  user_id!: string;

  @ApiProperty({ nullable: true, type: String })
  user_name!: string | null;

  @ApiProperty({ nullable: true, type: String, description: '기본 세션 역할 이름' })
  default_session_role!: string | null;

  @ApiProperty()
  is_leader!: boolean;
}

export class SessionRoleDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: SessionRoleCategory })
  category!: SessionRoleCategory;

  @ApiProperty()
  sort_order!: number;
}

export class WorshipTeamListResponseDto {
  @ApiProperty({ type: [WorshipTeamDto] })
  items!: WorshipTeamDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;
}

export class WorshipTeamMemberListResponseDto {
  @ApiProperty({ type: [WorshipTeamMemberDto] })
  items!: WorshipTeamMemberDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;
}

export class SessionRoleListResponseDto {
  @ApiProperty({ type: [SessionRoleDto] })
  items!: SessionRoleDto[];
}

export class DeleteWorshipResponseDto {
  @ApiProperty()
  deleted!: boolean;
}
