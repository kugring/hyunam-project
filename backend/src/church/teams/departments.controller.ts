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
  CreateDepartmentBodyDto,
  CreateDepartmentMemberBodyDto,
  DeleteDepartmentMemberResponseDto,
  DeleteDepartmentResponseDto,
  DepartmentDto,
  DepartmentIdParamDto,
  DepartmentListResponseDto,
  DepartmentMemberDto,
  DepartmentMemberIdParamDto,
  DepartmentMemberListResponseDto,
  ListDepartmentsQueryDto,
  PatchDepartmentBodyDto,
} from './dto/departments.dto';
import { OrganizationMembershipService } from './organization-membership.service';
import { TeamOrganizationService } from './team-organization.service';

@ApiTags('church-departments')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('church/departments')
export class DepartmentsController {
  constructor(
    private readonly queryService: ChurchOrganizationQueryService,
    private readonly teamOrganizationService: TeamOrganizationService,
    private readonly organizationMembershipService: OrganizationMembershipService,
  ) {}

  @Get()
  @ApiOperation({ summary: '접근 가능한 부서 목록' })
  @ApiOkResponse({ type: DepartmentListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListDepartmentsQueryDto,
  ): Promise<DepartmentListResponseDto> {
    return this.queryService.listDepartments({
      actorUserId: principal.userId,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationCreation()
  @ApiOperation({ summary: 'Team+Department 생성 (ORG_MANAGE GLOBAL)' })
  @ApiOkResponse({ type: DepartmentDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateDepartmentBodyDto,
  ): Promise<DepartmentDto> {
    const created = await this.teamOrganizationService.create({
      actorUserId: principal.userId,
      type: TeamType.DEPARTMENT,
      name: body.name,
      category: body.category,
      description: body.description,
      contact: body.contact,
      sortOrder: body.sort_order,
    });
    return this.queryService.getDepartment(principal.userId, created.organizationId);
  }

  @Get(':id')
  @ApiOperation({ summary: '부서 상세' })
  @ApiOkResponse({ type: DepartmentDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentIdParamDto,
  ): Promise<DepartmentDto> {
    return this.queryService.getDepartment(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }

  @Patch(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.DEPARTMENT, 'id')
  @ApiOperation({ summary: '부서 수정' })
  @ApiOkResponse({ type: DepartmentDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentIdParamDto,
    @Body() body: PatchDepartmentBodyDto,
  ): Promise<DepartmentDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.update({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.DEPARTMENT,
      name: body.name,
      category: body.category,
      description: body.description,
      contact: body.contact,
      sortOrder: body.sort_order,
    });
    return this.queryService.getDepartment(principal.userId, organizationId);
  }

  @Delete(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.DEPARTMENT, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Department 삭제' })
  @ApiOkResponse({ type: DeleteDepartmentResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentIdParamDto,
  ): Promise<DeleteDepartmentResponseDto> {
    await this.teamOrganizationService.delete({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      type: TeamType.DEPARTMENT,
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.DEPARTMENT, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Department 복원' })
  @ApiOkResponse({ type: DepartmentDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentIdParamDto,
  ): Promise<DepartmentDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.restore({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.DEPARTMENT,
    });
    return this.queryService.getDepartment(principal.userId, organizationId);
  }

  @Get(':id/members')
  @ApiOperation({ summary: '부서 구성원 목록' })
  @ApiOkResponse({ type: DepartmentMemberListResponseDto })
  listMembers(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentIdParamDto,
    @Query() query: ListDepartmentsQueryDto,
  ): Promise<DepartmentMemberListResponseDto> {
    return this.queryService.listDepartmentMembers({
      actorUserId: principal.userId,
      departmentId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/members')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.DEPARTMENT, 'id')
  @ApiOperation({ summary: '부서 구성원 추가' })
  @ApiOkResponse({ type: DepartmentMemberDto })
  async addMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentIdParamDto,
    @Body() body: CreateDepartmentMemberBodyDto,
  ): Promise<DepartmentMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const created = await this.organizationMembershipService.add({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.DEPARTMENT,
      userId: parseIdString(body.user_id, 'user_id'),
      role: body.role,
      isLeader: body.is_leader,
    });
    return this.queryService.getDepartmentMember(
      principal.userId,
      organizationId,
      created.membershipId,
    );
  }

  @Delete(':id/members/:memberId')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.DEPARTMENT, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '부서 구성원 제외' })
  @ApiOkResponse({ type: DeleteDepartmentMemberResponseDto })
  async removeMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentMemberIdParamDto,
  ): Promise<DeleteDepartmentMemberResponseDto> {
    await this.organizationMembershipService.remove({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      membershipId: parseIdString(params.memberId, 'memberId'),
      type: TeamType.DEPARTMENT,
    });
    return { deleted: true };
  }

  @Post(':id/members/:memberId/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.DEPARTMENT, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '부서 구성원 복귀' })
  @ApiOkResponse({ type: DepartmentMemberDto })
  async restoreMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: DepartmentMemberIdParamDto,
  ): Promise<DepartmentMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const membershipId = parseIdString(params.memberId, 'memberId');
    await this.organizationMembershipService.restore({
      actorUserId: principal.userId,
      organizationId,
      membershipId,
      type: TeamType.DEPARTMENT,
    });
    return this.queryService.getDepartmentMember(
      principal.userId,
      organizationId,
      membershipId,
    );
  }
}
