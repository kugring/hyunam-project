import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class UserIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class ListUsersQueryDto {
  @ApiPropertyOptional({ description: '이름·닉네임·이메일·연락처 부분일치', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  /*
   * 보관된 사용자를 요청할 길이 없으면 `POST /users/{id}/restore`가 도달 불가능해진다 —
   * 복원 버튼은 있는데 복원할 대상을 못 고른다.
   */
  @ApiPropertyOptional({
    enum: ['ACTIVE', 'DELETED', 'ALL'],
    description: '기본 ACTIVE. 보관 목록은 DELETED',
  })
  @IsOptional()
  @IsIn(['ACTIVE', 'DELETED', 'ALL'])
  scope?: 'ACTIVE' | 'DELETED' | 'ALL';

  @ApiPropertyOptional({ description: 'cursor 페이지네이션' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ description: '1~100, 기본 20', minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PatchUserBodyDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ nullable: true, type: String, maxLength: 100 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(100)
  nickname?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, description: 'phone_number', maxLength: 30 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiIdProperty({ required: false, description: 'ChurchPosition id (레벨 100)' })
  @IsOptional()
  @IsIdString()
  position_id?: string;
}

export class UserPositionDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  authority_level!: number;
}

export class UserSummaryDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  nickname!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  email!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  phone!: string | null;

  /** 보관 시각. `null`이면 활성이다. 사용 여부는 이것으로만 판단한다. */
  @ApiPropertyOptional({ nullable: true, type: String, example: '2026-07-01T10:00:00.000Z' })
  deleted_at!: string | null;

  @ApiProperty({ type: UserPositionDto })
  position!: UserPositionDto;
}

export class PageInfoDto {
  @ApiProperty()
  has_next!: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;
}

export class UserListResponseDto {
  @ApiProperty({ type: [UserSummaryDto] })
  items!: UserSummaryDto[];

  @ApiProperty({ type: PageInfoDto })
  page_info!: PageInfoDto;
}

export class UserMembershipDto {
  @ApiProperty({ enum: ['worship', 'department', 'other'] })
  kind!: 'worship' | 'department' | 'other';

  @ApiIdProperty()
  organization_id!: string;

  @ApiProperty()
  organization_name!: string;

  @ApiIdProperty()
  member_id!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  role_or_part!: string | null;

  @ApiProperty()
  is_leader!: boolean;
}

export class UserMembershipsResponseDto {
  @ApiProperty({ type: [UserMembershipDto] })
  items!: UserMembershipDto[];
}

export class DeleteUserResponseDto {
  @ApiProperty()
  deleted!: boolean;
}

export class RestoreUserResponseDto {
  @ApiProperty()
  restored!: boolean;
}
