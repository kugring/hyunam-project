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
import { PermissionScopeType, TeamType } from '@prisma/client';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  OrganizationScopeGuard,
  RequireOrganizationCreation,
  RequireOrganizationManagement,
  type AuthPrincipal,
} from '@/identity/auth';

import { ChurchOrganizationQueryService } from './church-organization-query.service';
import {
  CreateOtherBodyDto,
  CreateOtherMemberBodyDto,
  DeleteOtherMemberResponseDto,
  DeleteOtherResponseDto,
  ListOthersQueryDto,
  OtherDto,
  OtherIdParamDto,
  OtherListResponseDto,
  OtherMemberDto,
  OtherMemberIdParamDto,
  OtherMemberListResponseDto,
  PatchOtherBodyDto,
} from './dto/others.dto';
import { OrganizationMembershipService } from './organization-membership.service';
import { TeamOrganizationService } from './team-organization.service';

@ApiTags('church-others')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('church/others')
export class OthersController {
  constructor(
    private readonly queryService: ChurchOrganizationQueryService,
    private readonly teamOrganizationService: TeamOrganizationService,
    private readonly organizationMembershipService: OrganizationMembershipService,
  ) {}

  @Get()
  @ApiOperation({ summary: '접근 가능한 기타 조직 목록' })
  @ApiOkResponse({ type: OtherListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListOthersQueryDto,
  ): Promise<OtherListResponseDto> {
    return this.queryService.listOthers({
      actorUserId: principal.userId,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationCreation()
  @ApiOperation({ summary: 'Team+Other 생성 (ORG_MANAGE GLOBAL)' })
  @ApiOkResponse({ type: OtherDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateOtherBodyDto,
  ): Promise<OtherDto> {
    const created = await this.teamOrganizationService.create({
      actorUserId: principal.userId,
      type: TeamType.OTHER,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getOther(principal.userId, created.organizationId);
  }

  @Get(':id')
  @ApiOperation({ summary: '기타 조직 상세' })
  @ApiOkResponse({ type: OtherDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherIdParamDto,
  ): Promise<OtherDto> {
    return this.queryService.getOther(principal.userId, parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.OTHER, 'id')
  @ApiOperation({ summary: '기타 조직 수정' })
  @ApiOkResponse({ type: OtherDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherIdParamDto,
    @Body() body: PatchOtherBodyDto,
  ): Promise<OtherDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.update({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.OTHER,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getOther(principal.userId, organizationId);
  }

  @Delete(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.OTHER, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Other 삭제' })
  @ApiOkResponse({ type: DeleteOtherResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherIdParamDto,
  ): Promise<DeleteOtherResponseDto> {
    await this.teamOrganizationService.delete({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      type: TeamType.OTHER,
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.OTHER, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Other 복원' })
  @ApiOkResponse({ type: OtherDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherIdParamDto,
  ): Promise<OtherDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.restore({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.OTHER,
    });
    return this.queryService.getOther(principal.userId, organizationId);
  }

  @Get(':id/members')
  @ApiOperation({ summary: '기타 조직 구성원 목록' })
  @ApiOkResponse({ type: OtherMemberListResponseDto })
  listMembers(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherIdParamDto,
    @Query() query: ListOthersQueryDto,
  ): Promise<OtherMemberListResponseDto> {
    return this.queryService.listOtherMembers({
      actorUserId: principal.userId,
      otherId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/members')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.OTHER, 'id')
  @ApiOperation({ summary: '기타 조직 구성원 추가' })
  @ApiOkResponse({ type: OtherMemberDto })
  async addMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherIdParamDto,
    @Body() body: CreateOtherMemberBodyDto,
  ): Promise<OtherMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const created = await this.organizationMembershipService.add({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.OTHER,
      userId: parseIdString(body.user_id, 'user_id'),
      role: body.role,
      isLeader: body.is_leader,
    });
    return this.queryService.getOtherMember(
      principal.userId,
      organizationId,
      created.membershipId,
    );
  }

  @Delete(':id/members/:memberId')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.OTHER, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '기타 조직 구성원 제외' })
  @ApiOkResponse({ type: DeleteOtherMemberResponseDto })
  async removeMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherMemberIdParamDto,
  ): Promise<DeleteOtherMemberResponseDto> {
    await this.organizationMembershipService.remove({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      membershipId: parseIdString(params.memberId, 'memberId'),
      type: TeamType.OTHER,
    });
    return { deleted: true };
  }

  @Post(':id/members/:memberId/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.OTHER, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '기타 조직 구성원 복귀' })
  @ApiOkResponse({ type: OtherMemberDto })
  async restoreMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OtherMemberIdParamDto,
  ): Promise<OtherMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const membershipId = parseIdString(params.memberId, 'memberId');
    await this.organizationMembershipService.restore({
      actorUserId: principal.userId,
      organizationId,
      membershipId,
      type: TeamType.OTHER,
    });
    return this.queryService.getOtherMember(
      principal.userId,
      organizationId,
      membershipId,
    );
  }
}
