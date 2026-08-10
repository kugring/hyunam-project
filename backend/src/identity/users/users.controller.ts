import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import {
  DeleteUserResponseDto,
  ListUsersQueryDto,
  PatchUserBodyDto,
  RestoreUserResponseDto,
  UserIdParamDto,
  UserListResponseDto,
  UserMembershipsResponseDto,
  UserSummaryDto,
} from './dto/users.dto';
import { UserAccountLifecycleService } from './user-account-lifecycle.service';
import { UserProfileService } from './user-profile.service';
import { UserQueryService } from './user-query.service';

@ApiTags('users')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly userQueryService: UserQueryService,
    private readonly userProfileService: UserProfileService,
    private readonly userAccountLifecycleService: UserAccountLifecycleService,
  ) {}

  @Get()
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(80)
  @ApiOperation({ summary: '사용자 검색·목록 (레벨 80+)' })
  @ApiOkResponse({ type: UserListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListUsersQueryDto,
  ): Promise<UserListResponseDto> {
    return this.userQueryService.listUsers({
      actorUserId: principal.userId,
      q: query.q,
      scope: query.scope,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id/memberships')
  @ApiOperation({ summary: '조직 소속 목록 (본인 또는 레벨 80+)' })
  @ApiOkResponse({ type: UserMembershipsResponseDto })
  memberships(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: UserIdParamDto,
  ): Promise<UserMembershipsResponseDto> {
    return this.userQueryService.listMemberships(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: '사용자 상세 (본인 또는 레벨 80+)' })
  @ApiOkResponse({ type: UserSummaryDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: UserIdParamDto,
  ): Promise<UserSummaryDto> {
    return this.userQueryService.getUser(principal.userId, parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @ApiOperation({ summary: '사용자 프로필·직책 수정 (필드별 권한)' })
  @ApiOkResponse({ type: UserSummaryDto })
  patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: UserIdParamDto,
    @Body() body: PatchUserBodyDto,
  ): Promise<UserSummaryDto> {
    return this.userProfileService.patchUser(
      principal.userId,
      parseIdString(params.id, 'id'),
      body,
    );
  }

  @Delete(':id')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: 'User·개인 CafeAccount 연동 삭제 (레벨 100)' })
  @ApiOkResponse({ type: DeleteUserResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: UserIdParamDto,
  ): Promise<DeleteUserResponseDto> {
    await this.userAccountLifecycleService.deleteUser({
      actorUserId: principal.userId,
      targetUserId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: 'User·개인 CafeAccount 복원 (레벨 100)' })
  @ApiOkResponse({ type: RestoreUserResponseDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: UserIdParamDto,
  ): Promise<RestoreUserResponseDto> {
    await this.userAccountLifecycleService.restoreUser({
      actorUserId: principal.userId,
      targetUserId: parseIdString(params.id, 'id'),
    });
    return { restored: true };
  }
}
