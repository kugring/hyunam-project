import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsString, MinLength } from 'class-validator';

import { ApiIdProperty } from '@/common/http';

import { OAUTH_PROVIDER_SLUGS } from '../oauth-provider';

export class OAuthProviderParamDto {
  @ApiProperty({ enum: OAUTH_PROVIDER_SLUGS })
  @IsIn([...OAUTH_PROVIDER_SLUGS])
  provider!: string;
}

export class RefreshTokenBodyDto {
  @ApiProperty({ description: 'refresh JWT' })
  @IsString()
  @MinLength(1)
  refresh_token!: string;
}

export class AuthTokenResponseDto {
  @ApiProperty()
  access_token!: string;

  @ApiProperty()
  refresh_token!: string;

  @ApiProperty({ example: 'Bearer' })
  token_type!: string;

  @ApiProperty({ description: 'access token 만료까지 초', example: 900 })
  expires_in!: number;
}

export class LogoutResponseDto {
  @ApiProperty()
  revoked!: boolean;
}

export class LogoutAllResponseDto {
  @ApiProperty()
  revoked_count!: number;
}

export class AuthMePositionDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  authority_level!: number;
}

export class AuthMePermissionDto {
  @ApiProperty()
  permission_code!: string;

  @ApiProperty()
  scope_type!: string;

  @ApiIdProperty({ nullable: true, description: 'GLOBAL이면 null' })
  scope_id!: string | null;

  @ApiProperty()
  can_delegate!: boolean;
}

export class AuthMeResponseDto {
  @ApiIdProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  nickname!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  email!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, description: 'phone_number' })
  phone!: string | null;

  @ApiProperty({ type: AuthMePositionDto })
  position!: AuthMePositionDto;

  @ApiProperty({ type: [AuthMePermissionDto] })
  permissions!: AuthMePermissionDto[];
}
