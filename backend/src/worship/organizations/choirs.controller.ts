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

import { ChoirAccessGuard, RequireChoirAccess } from '../access';
import {
  ChoirDto,
  ChoirIdParamDto,
  ChoirListResponseDto,
  ChoirMemberDto,
  ChoirMemberIdParamDto,
  ChoirMemberListResponseDto,
  CreateChoirBodyDto,
  CreateChoirMemberBodyDto,
  DeleteChoirMemberResponseDto,
  DeleteChoirResponseDto,
  ListChoirsQueryDto,
  PatchChoirBodyDto,
} from './dto/choirs.dto';
import { WorshipOrganizationQueryService } from './worship-organization-query.service';

@ApiTags('worship-choirs')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/choirs')
export class ChoirsController {
  constructor(
    private readonly queryService: WorshipOrganizationQueryService,
    private readonly teamOrganizationService: TeamOrganizationService,
    private readonly organizationMembershipService: OrganizationMembershipService,
  ) {}

  @Get()
  @ApiOperation({ summary: '접근 가능한 성가대 목록' })
  @ApiOkResponse({ type: ChoirListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListChoirsQueryDto,
  ): Promise<ChoirListResponseDto> {
    return this.queryService.listChoirs({
      actorUserId: principal.userId,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationCreation()
  @ApiOperation({ summary: 'Team+Choir 생성 (ORG_MANAGE GLOBAL)' })
  @ApiOkResponse({ type: ChoirDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateChoirBodyDto,
  ): Promise<ChoirDto> {
    const created = await this.teamOrganizationService.create({
      actorUserId: principal.userId,
      type: TeamType.CHOIR,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getChoir(created.organizationId);
  }

  @Get(':id')
  @UseGuards(ChoirAccessGuard)
  @RequireChoirAccess('id')
  @ApiOperation({ summary: '성가대 상세' })
  @ApiOkResponse({ type: ChoirDto })
  getOne(@Param() params: ChoirIdParamDto): Promise<ChoirDto> {
    return this.queryService.getChoir(parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @ApiOperation({ summary: '성가대 수정' })
  @ApiOkResponse({ type: ChoirDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
    @Body() body: PatchChoirBodyDto,
  ): Promise<ChoirDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.update({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.CHOIR,
      name: body.name,
      description: body.description,
    });
    return this.queryService.getChoir(organizationId);
  }

  @Delete(':id')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Choir 삭제' })
  @ApiOkResponse({ type: DeleteChoirResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
  ): Promise<DeleteChoirResponseDto> {
    await this.teamOrganizationService.delete({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      type: TeamType.CHOIR,
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Team+Choir 복원' })
  @ApiOkResponse({ type: ChoirDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
  ): Promise<ChoirDto> {
    const organizationId = parseIdString(params.id, 'id');
    await this.teamOrganizationService.restore({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.CHOIR,
    });
    return this.queryService.getChoir(organizationId);
  }

  @Get(':id/members')
  @UseGuards(ChoirAccessGuard)
  @RequireChoirAccess('id')
  @ApiOperation({ summary: '성가대 구성원 목록' })
  @ApiOkResponse({ type: ChoirMemberListResponseDto })
  listMembers(
    @Param() params: ChoirIdParamDto,
    @Query() query: ListChoirsQueryDto,
  ): Promise<ChoirMemberListResponseDto> {
    return this.queryService.listChoirMembers({
      choirId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/members')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @ApiOperation({ summary: '성가대 구성원 추가' })
  @ApiOkResponse({ type: ChoirMemberDto })
  async addMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
    @Body() body: CreateChoirMemberBodyDto,
  ): Promise<ChoirMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const created = await this.organizationMembershipService.add({
      actorUserId: principal.userId,
      organizationId,
      type: TeamType.CHOIR,
      userId: parseIdString(body.user_id, 'user_id'),
      voicePart: body.voice_part,
      isConductor: body.is_conductor,
      isAccompanist: body.is_accompanist,
      isLeader: body.is_leader,
      joinedAt: parseOptionalDate(body.joined_at),
    });
    return this.queryService.getChoirMember(organizationId, created.membershipId);
  }

  @Delete(':id/members/:memberId')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 구성원 제외' })
  @ApiOkResponse({ type: DeleteChoirMemberResponseDto })
  async removeMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirMemberIdParamDto,
  ): Promise<DeleteChoirMemberResponseDto> {
    await this.organizationMembershipService.remove({
      actorUserId: principal.userId,
      organizationId: parseIdString(params.id, 'id'),
      membershipId: parseIdString(params.memberId, 'memberId'),
      type: TeamType.CHOIR,
    });
    return { deleted: true };
  }

  @Post(':id/members/:memberId/restore')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 구성원 복귀' })
  @ApiOkResponse({ type: ChoirMemberDto })
  async restoreMember(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirMemberIdParamDto,
  ): Promise<ChoirMemberDto> {
    const organizationId = parseIdString(params.id, 'id');
    const membershipId = parseIdString(params.memberId, 'memberId');
    await this.organizationMembershipService.restore({
      actorUserId: principal.userId,
      organizationId,
      membershipId,
      type: TeamType.CHOIR,
    });
    return this.queryService.getChoirMember(organizationId, membershipId);
  }
}

function parseOptionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return new Date(value);
}
