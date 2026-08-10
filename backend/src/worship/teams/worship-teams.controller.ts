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
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionScopeType, TeamType } from '@prisma/client';

import {
  OrganizationMembershipService,
  TeamOrganizationService,
} from '@/church/teams';
import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  OrganizationScopeGuard,
  RequireOrganizationCreation,
  RequireOrganizationManagement,
  type AuthPrincipal,
} from '@/identity/auth';

import {
  RequireWorshipLeader,
  RequireWorshipTeamAccess,
  WorshipLeaderGuard,
  WorshipTeamAccessGuard,
} from '../access';
import {
  CreateSessionRoleBodyDto,
  CreateWorshipTeamBodyDto,
  CreateWorshipTeamMemberBodyDto,
  DeleteWorshipResponseDto,
  ListWorshipTeamsQueryDto,
  PatchSessionRoleBodyDto,
  PatchWorshipTeamBodyDto,
  SessionRoleDto,
  SessionRoleIdParamDto,
  SessionRoleListResponseDto,
  WorshipTeamDto,
  WorshipTeamIdParamDto,
  WorshipTeamListResponseDto,
  WorshipTeamMemberDto,
  WorshipTeamMemberIdParamDto,
  WorshipTeamMemberListResponseDto,
} from './dto/worship-teams.dto';
import { SessionRoleService } from './session-role.service';
import { WorshipTeamQueryService } from './worship-team-query.service';

@ApiTags('worship-teams')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/teams')
export class WorshipTeamsController {
  constructor(
    private readonly queryService: WorshipTeamQueryService,
    private readonly teamOrganizationService: TeamOrganizationService,
    private readonly membershipService: OrganizationMembershipService,
    private readonly sessionRoleService: SessionRoleService,
  ) {}

  @Get()
  @ApiOperation({ summary: '접근 가능한 찬양팀 목록 (성가대 포함)' })
  @ApiOkResponse({ type: WorshipTeamListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListWorshipTeamsQueryDto,
  ): Promise<WorshipTeamListResponseDto> {
    return this.queryService.listTeams({
      actorUserId: principal.userId,
      cursor: query.cursor,
      limit: query.limit,
    }) as unknown as Promise<WorshipTeamListResponseDto>;
  }

  @Post()
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationCreation()
  @ApiOperation({ summary: 'Team+WorshipTeam 생성 (ORG_MANAGE GLOBAL)' })
  @ApiOkResponse({ type: WorshipTeamDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateWorshipTeamBodyDto,
  ): Promise<WorshipTeamDto> {
    const created = await this.teamOrganizationService.create({
      actorUserId: principal.userId,
      type: TeamType.WORSHIP,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getTeam(principal.userId, created.organizationId);
  }

  @Get(':id')
  @UseGuards(WorshipTeamAccessGuard)
  @RequireWorshipTeamAccess('id')
  @ApiOperation({ summary: '찬양팀 상세' })
  @ApiOkResponse({ type: WorshipTeamDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
  ): Promise<WorshipTeamDto> {
    return this.queryService.getTeam(principal.userId, parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.WORSHIP, 'id')
  @ApiOperation({ summary: '찬양팀 수정' })
  @ApiOkResponse({ type: WorshipTeamDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Body() body: PatchWorshipTeamBodyDto,
  ): Promise<WorshipTeamDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.update({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.WORSHIP,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getTeam(principal.userId, organizationId);
  }

  @Delete(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.WORSHIP, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+WorshipTeam 삭제' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.teamOrganizationService.delete({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      type: TeamType.WORSHIP,
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.WORSHIP, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+WorshipTeam 복원' })
  @ApiOkResponse({ type: WorshipTeamDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
  ): Promise<WorshipTeamDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.restore({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.WORSHIP,
    });
    return this.queryService.getTeam(principal.userId, organizationId);
  }

  @Get(':id/members')
  @UseGuards(WorshipTeamAccessGuard)
  @RequireWorshipTeamAccess('id')
  @ApiOperation({ summary: '찬양팀 구성원 목록' })
  @ApiOkResponse({ type: WorshipTeamMemberListResponseDto })
  listMembers(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Query() query: ListWorshipTeamsQueryDto,
  ): Promise<WorshipTeamMemberListResponseDto> {
    return this.queryService.listMembers({
      actorUserId: principal.userId,
      worshipTeamId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    }) as unknown as Promise<WorshipTeamMemberListResponseDto>;
  }

  @Post(':id/members')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('team', 'id')
  @ApiOperation({ summary: '찬양팀 구성원 추가 (인도자)' })
  @ApiOkResponse({ type: WorshipTeamMemberDto })
  async addMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Body() body: CreateWorshipTeamMemberBodyDto,
  ): Promise<WorshipTeamMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.membershipService.add({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.WORSHIP,
      userId: parseIdString(body.user_id, 'user_id'),
      defaultSessionRoleId:
        body.default_session_role_id === undefined || body.default_session_role_id === null
          ? null
          : parseIdString(body.default_session_role_id, 'default_session_role_id'),
      isLeader: body.is_leader,
    });
    const page = await this.queryService.listMembers({
      actorUserId: principal.userId,
      worshipTeamId: organizationId,
    });
    const added = page.items.find((item) => item.user_id === body.user_id);
    return added as WorshipTeamMemberDto;
  }

  @Delete(':id/members/:memberId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('team', 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양팀 구성원 제외 (인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async removeMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamMemberIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.membershipService.remove({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      membershipId: parseIdString(params.memberId, 'memberId'),
      type: TeamType.WORSHIP,
    });
    return { deleted: true };
  }

  @Post(':id/members/:memberId/restore')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('team', 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양팀 구성원 복귀 (인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async restoreMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamMemberIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.membershipService.restore({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      membershipId: parseIdString(params.memberId, 'memberId'),
      type: TeamType.WORSHIP,
    });
    return { deleted: true };
  }

  @Get(':id/session-roles')
  @UseGuards(WorshipTeamAccessGuard)
  @RequireWorshipTeamAccess('id')
  @ApiOperation({ summary: '세션 역할 목록' })
  @ApiOkResponse({ type: SessionRoleListResponseDto })
  listSessionRoles(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
  ): Promise<SessionRoleListResponseDto> {
    return this.queryService.listSessionRoles(
      principal.userId,
      parseIdString(params.id, 'id'),
    ) as Promise<SessionRoleListResponseDto>;
  }

  @Post(':id/session-roles')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('team', 'id')
  @ApiOperation({ summary: '세션 역할 추가 (인도자)' })
  @ApiOkResponse({ type: SessionRoleDto })
  async addSessionRole(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Body() body: CreateSessionRoleBodyDto,
  ): Promise<SessionRoleDto> {
    const worshipTeamId = parseIdString(params.id, 'id');
    const created = await this.sessionRoleService.create({
      actorUserId: principal.userId,
      worshipTeamId,
      name: body.name,
      category: body.category,
    });
    return this.queryService.getSessionRole(
      principal.userId,
      worshipTeamId,
      created.sessionRoleId,
    ) as Promise<SessionRoleDto>;
  }

  @Patch(':id/session-roles/:roleId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('team', 'id')
  @ApiOperation({ summary: '세션 역할 수정 (인도자)' })
  @ApiOkResponse({ type: SessionRoleDto })
  async patchSessionRole(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SessionRoleIdParamDto,
    @Body() body: PatchSessionRoleBodyDto,
  ): Promise<SessionRoleDto> {
    const worshipTeamId = parseIdString(params.id, 'id');
    const sessionRoleId = parseIdString(params.roleId, 'roleId');
    await this.sessionRoleService.update({
      actorUserId: principal.userId,
      worshipTeamId,
      sessionRoleId,
      name: body.name,
      category: body.category,
    });
    return this.queryService.getSessionRole(
      principal.userId,
      worshipTeamId,
      sessionRoleId,
    ) as Promise<SessionRoleDto>;
  }

  @Delete(':id/session-roles/:roleId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('team', 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '세션 역할 제외 (인도자). 과거 편성 기록은 남는다' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async removeSessionRole(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SessionRoleIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.sessionRoleService.remove({
      actorUserId: principal.userId,
      worshipTeamId: parseIdString(params.id, 'id'),
      sessionRoleId: parseIdString(params.roleId, 'roleId'),
    });
    return { deleted: true };
  }
}
