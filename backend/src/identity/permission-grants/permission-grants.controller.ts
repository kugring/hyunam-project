import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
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
import { PermissionScopeType } from '@prisma/client';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  globalPermissionScope,
  scopedPermissionScope,
  type AuthPrincipal,
  type PermissionCode,
  type ScopedPermissionType,
} from '@/identity/auth';
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import {
  CreatePermissionGrantBodyDto,
  CreatePermissionGrantResponseDto,
  ListPermissionGrantsQueryDto,
  PermissionGrantIdParamDto,
  PermissionGrantListResponseDto,
  RevokePermissionGrantResponseDto,
} from './dto/permission-grants.dto';
import { PermissionGrantLifecycleService } from './permission-grant-lifecycle.service';
import { PermissionGrantQueryService } from './permission-grant-query.service';

@ApiTags('church-permission-grants')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('church/permission-grants')
export class PermissionGrantsController {
  constructor(
    private readonly permissionGrantQueryService: PermissionGrantQueryService,
    private readonly permissionGrantLifecycleService: PermissionGrantLifecycleService,
  ) {}

  @Get()
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(80)
  @ApiOperation({ summary: '위임 목록 (레벨 80+)' })
  @ApiOkResponse({ type: PermissionGrantListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListPermissionGrantsQueryDto,
  ): Promise<PermissionGrantListResponseDto> {
    return this.permissionGrantQueryService.listGrants({
      actorUserId: principal.userId,
      granteeUserId: query.grantee_user_id,
      permissionCode: query.permission_code,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @ApiOperation({ summary: '범위 권한 부여' })
  @ApiOkResponse({ type: CreatePermissionGrantResponseDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreatePermissionGrantBodyDto,
  ): Promise<CreatePermissionGrantResponseDto> {
    if (
      body.scope_type === PermissionScopeType.GLOBAL &&
      body.scope_id !== undefined &&
      body.scope_id !== null &&
      body.scope_id !== ''
    ) {
      throw new BadRequestException({
        code: 'INVALID_SCOPE',
        message: 'GLOBAL scope는 scope_id를 비워야 합니다.',
        details: {},
      });
    }

    const scope =
      body.scope_type === PermissionScopeType.GLOBAL
        ? globalPermissionScope()
        : scopedPermissionScope(
            body.scope_type as ScopedPermissionType,
            parseScopeId(body.scope_id),
          );

    const granted = await this.permissionGrantLifecycleService.grantManual({
      actorUserId: principal.userId,
      granteeUserId: parseIdString(body.grantee_user_id, 'grantee_user_id'),
      permissionCode: body.permission_code as PermissionCode,
      scope,
      canDelegate: body.can_delegate,
      reason: body.reason,
    });

    return {
      id: granted.id.toString(),
      grantee_user_id: granted.granteeUserId.toString(),
      permission_code: granted.permissionCode,
      scope_type: granted.scopeType,
      scope_id: granted.scopeId === null ? null : granted.scopeId.toString(),
      can_delegate: granted.canDelegate,
      granted_by_user_id: granted.grantedByUserId.toString(),
    };
  }

  @Post(':id/revoke')
  @HttpCode(200)
  @ApiOperation({ summary: '권한 회수' })
  @ApiOkResponse({ type: RevokePermissionGrantResponseDto })
  async revoke(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PermissionGrantIdParamDto,
  ): Promise<RevokePermissionGrantResponseDto> {
    await this.permissionGrantLifecycleService.revokeManual({
      actorUserId: principal.userId,
      permissionGrantId: parseIdString(params.id, 'id'),
    });
    return { revoked: true };
  }
}

function parseScopeId(scopeId: string | null | undefined): bigint {
  if (scopeId === undefined || scopeId === null || scopeId === '') {
    throw new BadRequestException({
      code: 'INVALID_SCOPE',
      message: '조직 scope에는 scope_id가 필요합니다.',
      details: {},
    });
  }
  return parseIdString(scopeId, 'scope_id');
}
