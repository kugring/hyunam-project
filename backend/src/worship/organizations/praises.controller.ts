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

import { PraiseAccessGuard, RequirePraiseAccess } from '../access';
import {
  CreatePraiseBodyDto,
  CreatePraiseMemberBodyDto,
  DeletePraiseMemberResponseDto,
  DeletePraiseResponseDto,
  ListPraisesQueryDto,
  PatchPraiseBodyDto,
  PraiseDto,
  PraiseIdParamDto,
  PraiseListResponseDto,
  PraiseMemberDto,
  PraiseMemberIdParamDto,
  PraiseMemberListResponseDto,
} from './dto/praises.dto';
import { WorshipOrganizationQueryService } from './worship-organization-query.service';

@ApiTags('worship-praises')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/praises')
export class PraisesController {
  constructor(
    private readonly queryService: WorshipOrganizationQueryService,
    private readonly teamOrganizationService: TeamOrganizationService,
    private readonly organizationMembershipService: OrganizationMembershipService,
  ) {}

  @Get()
  @ApiOperation({ summary: '접근 가능한 찬양팀 목록' })
  @ApiOkResponse({ type: PraiseListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListPraisesQueryDto,
  ): Promise<PraiseListResponseDto> {
    return this.queryService.listPraises({
      actorUserId: principal.userId,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationCreation()
  @ApiOperation({ summary: 'Team+Praise 생성 (ORG_MANAGE GLOBAL)' })
  @ApiOkResponse({ type: PraiseDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreatePraiseBodyDto,
  ): Promise<PraiseDto> {
    const created = await this.teamOrganizationService.create({
      actorUserId: principal.userId,
      type: TeamType.PRAISE,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getPraise(created.organizationId);
  }

  @Get(':id')
  @UseGuards(PraiseAccessGuard)
  @RequirePraiseAccess('id')
  @ApiOperation({ summary: '찬양팀 상세' })
  @ApiOkResponse({ type: PraiseDto })
  getOne(@Param() params: PraiseIdParamDto): Promise<PraiseDto> {
    return this.queryService.getPraise(parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @ApiOperation({ summary: '찬양팀 수정' })
  @ApiOkResponse({ type: PraiseDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Body() body: PatchPraiseBodyDto,
  ): Promise<PraiseDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.update({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.PRAISE,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getPraise(organizationId);
  }

  @Delete(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Praise 삭제' })
  @ApiOkResponse({ type: DeletePraiseResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<DeletePraiseResponseDto> {
    await this.teamOrganizationService.delete({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      type: TeamType.PRAISE,
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Praise 복원' })
  @ApiOkResponse({ type: PraiseDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<PraiseDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.restore({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.PRAISE,
    });
    return this.queryService.getPraise(organizationId);
  }

  @Get(':id/members')
  @UseGuards(PraiseAccessGuard)
  @RequirePraiseAccess('id')
  @ApiOperation({ summary: '찬양팀 구성원 목록' })
  @ApiOkResponse({ type: PraiseMemberListResponseDto })
  listMembers(
    @Param() params: PraiseIdParamDto,
    @Query() query: ListPraisesQueryDto,
  ): Promise<PraiseMemberListResponseDto> {
    return this.queryService.listPraiseMembers({
      praiseId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/members')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @ApiOperation({ summary: '찬양팀 구성원 추가' })
  @ApiOkResponse({ type: PraiseMemberDto })
  async addMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Body() body: CreatePraiseMemberBodyDto,
  ): Promise<PraiseMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const created = await this.organizationMembershipService.add({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.PRAISE,
      userId: parseIdString(body.user_id, 'user_id'),
      part: body.part,
      isLeader: body.is_leader,
      joinedAt: parseOptionalDate(body.joined_at),
    });
    return this.queryService.getPraiseMember(organizationId, created.membershipId);
  }

  @Delete(':id/members/:memberId')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양팀 구성원 제외' })
  @ApiOkResponse({ type: DeletePraiseMemberResponseDto })
  async removeMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseMemberIdParamDto,
  ): Promise<DeletePraiseMemberResponseDto> {
    await this.organizationMembershipService.remove({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      membershipId: parseIdString(params.memberId, 'memberId'),
      type: TeamType.PRAISE,
    });
    return { deleted: true };
  }

  @Post(':id/members/:memberId/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양팀 구성원 복귀' })
  @ApiOkResponse({ type: PraiseMemberDto })
  async restoreMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseMemberIdParamDto,
  ): Promise<PraiseMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const membershipId = parseIdString(params.memberId, 'memberId');
    await this.organizationMembershipService.restore({
      actorUserId: principal.userId,
      organizationId,
      membershipId,
      type: TeamType.PRAISE,
    });
    return this.queryService.getPraiseMember(organizationId, membershipId);
  }
}

function parseOptionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return new Date(value);
}
