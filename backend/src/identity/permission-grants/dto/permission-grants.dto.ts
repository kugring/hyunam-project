import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';
import { PERMISSION_CODES } from '@/identity/auth';

const SCOPE_TYPES = ['GLOBAL', 'PRAISE', 'CHOIR', 'DEPARTMENT', 'OTHER'] as const;

export class PermissionGrantIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListPermissionGrantsQueryDto {
  @ApiIdProperty({ required: false })
  @IsOptional()
  @IsIdString()
  grantee_user_id?: string;

  @ApiPropertyOptional({ enum: PERMISSION_CODES })
  @IsOptional()
  @IsIn([...PERMISSION_CODES])
  permission_code?: string;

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

export class CreatePermissionGrantBodyDto {
  @ApiIdProperty()
  @IsIdString()
  grantee_user_id!: string;

  @ApiProperty({ enum: PERMISSION_CODES })
  @IsIn([...PERMISSION_CODES])
  permission_code!: (typeof PERMISSION_CODES)[number];

  @ApiProperty({ enum: SCOPE_TYPES })
  @IsIn([...SCOPE_TYPES])
  scope_type!: (typeof SCOPE_TYPES)[number];

  @ApiIdProperty({
    required: false,
    nullable: true,
    description: 'GLOBAL이면 null/생략',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsIdString()
  scope_id?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  can_delegate?: boolean;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 500 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}

export class PermissionGrantDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  grantee_user_id!: string;

  @ApiProperty()
  permission_code!: string;

  @ApiProperty()
  scope_type!: string;

  @ApiIdProperty({ nullable: true })
  scope_id!: string | null;

  @ApiProperty()
  can_delegate!: boolean;

  @ApiProperty()
  grant_source!: string;

  @ApiIdProperty()
  granted_by_user_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  reason!: string | null;
}

export class PageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class PermissionGrantListResponseDto {
  @ApiProperty({ type: [PermissionGrantDto] })
  items!: PermissionGrantDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

export class CreatePermissionGrantResponseDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  grantee_user_id!: string;

  @ApiProperty()
  permission_code!: string;

  @ApiProperty()
  scope_type!: string;

  @ApiIdProperty({ nullable: true })
  scope_id!: string | null;

  @ApiProperty()
  can_delegate!: boolean;

  @ApiIdProperty()
  granted_by_user_id!: string;
}

export class RevokePermissionGrantResponseDto {
  @ApiProperty()
  revoked!: boolean;
}
