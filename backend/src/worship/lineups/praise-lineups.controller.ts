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
import { PermissionScopeType } from '@prisma/client';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  OrganizationScopeGuard,
  RequireOrganizationManagement,
  type AuthPrincipal,
} from '@/identity/auth';

import { PraiseAccessGuard, RequirePraiseAccess } from '../access';
import {
  CreatePraiseLineupAssignmentBodyDto,
  CreatePraiseLineupBodyDto,
  DeletePraiseLineupAssignmentResponseDto,
  DeletePraiseLineupResponseDto,
  ListPraiseLineupsQueryDto,
  PatchPraiseLineupAssignmentBodyDto,
  PatchPraiseLineupBodyDto,
  PraiseIdParamDto,
  PraiseLineupAssignmentDto,
  PraiseLineupAssignmentIdParamDto,
  PraiseLineupDto,
  PraiseLineupIdParamDto,
  PraiseLineupListResponseDto,
} from './dto/praise-lineups.dto';
import { PraiseLineupAssignmentService } from './praise-lineup-assignment.service';
import { PraiseLineupService } from './praise-lineup.service';
import { WorshipLineupQueryService } from './worship-lineup-query.service';

@ApiTags('worship-praise-lineups')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/praises')
export class PraiseLineupsNestedController {
  constructor(
    private readonly queryService: WorshipLineupQueryService,
    private readonly praiseLineupService: PraiseLineupService,
  ) {}

  @Get(':id/lineups')
  @UseGuards(PraiseAccessGuard)
  @RequirePraiseAccess('id')
  @ApiOperation({ summary: '찬양팀 편성 목록' })
  @ApiOkResponse({ type: PraiseLineupListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Query() query: ListPraiseLineupsQueryDto,
  ): Promise<PraiseLineupListResponseDto> {
    return this.queryService.listPraiseLineups({
      actorUserId: principal.userId,
      praiseId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/lineups')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @ApiOperation({ summary: '찬양팀 편성 생성' })
  @ApiOkResponse({ type: PraiseLineupDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Body() body: CreatePraiseLineupBodyDto,
  ): Promise<PraiseLineupDto> {
    const created = await this.praiseLineupService.create({
      actorUserId: principal.userId,
      praiseId: parseIdString(params.id, 'id'),
      serviceDate: parseServiceDate(body.service_date),
      status: body.status,
      serviceOccurrenceId: optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      note: body.note,
    });
    return this.queryService.getPraiseLineup(principal.userId, created.id);
  }
}

@ApiTags('worship-praise-lineups')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/praise-lineups')
export class PraiseLineupsController {
  constructor(
    private readonly queryService: WorshipLineupQueryService,
    private readonly praiseLineupService: PraiseLineupService,
    private readonly praiseLineupAssignmentService: PraiseLineupAssignmentService,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: '찬양 편성 상세·배정' })
  @ApiOkResponse({ type: PraiseLineupDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupIdParamDto,
  ): Promise<PraiseLineupDto> {
    return this.queryService.getPraiseLineup(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: '찬양 편성 수정·확정' })
  @ApiOkResponse({ type: PraiseLineupDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupIdParamDto,
    @Body() body: PatchPraiseLineupBodyDto,
  ): Promise<PraiseLineupDto> {
    const lineupId = parseIdString(params.id, 'id');
    await this.praiseLineupService.update({
      actorUserId: principal.userId,
      praiseLineupId: lineupId,
      serviceDate:
        body.service_date === undefined ? undefined : parseServiceDate(body.service_date),
      status: body.status,
      serviceOccurrenceId:
        body.service_occurrence_id === undefined
          ? undefined
          : optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      note: body.note,
    });
    return this.queryService.getPraiseLineup(principal.userId, lineupId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 편성 보관' })
  @ApiOkResponse({ type: DeletePraiseLineupResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupIdParamDto,
  ): Promise<DeletePraiseLineupResponseDto> {
    await this.praiseLineupService.archive({
      actorUserId: principal.userId,
      praiseLineupId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 편성 복원' })
  @ApiOkResponse({ type: PraiseLineupDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupIdParamDto,
  ): Promise<PraiseLineupDto> {
    const lineupId = parseIdString(params.id, 'id');
    await this.praiseLineupService.restore({
      actorUserId: principal.userId,
      praiseLineupId: lineupId,
    });
    return this.queryService.getPraiseLineup(principal.userId, lineupId);
  }

  @Post(':id/assignments')
  @ApiOperation({ summary: '찬양 편성 배정 추가' })
  @ApiOkResponse({ type: PraiseLineupAssignmentDto })
  async addAssignment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupIdParamDto,
    @Body() body: CreatePraiseLineupAssignmentBodyDto,
  ): Promise<PraiseLineupAssignmentDto> {
    const created = await this.praiseLineupAssignmentService.add({
      actorUserId: principal.userId,
      praiseLineupId: parseIdString(params.id, 'id'),
      userId: parseIdString(body.user_id, 'user_id'),
      part: body.part,
    });
    return this.queryService.getPraiseLineupAssignment(principal.userId, created.id);
  }
}

@ApiTags('worship-praise-lineups')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/praise-lineup-assignments')
export class PraiseLineupAssignmentsController {
  constructor(
    private readonly queryService: WorshipLineupQueryService,
    private readonly praiseLineupAssignmentService: PraiseLineupAssignmentService,
  ) {}

  @Patch(':id')
  @ApiOperation({ summary: '찬양 편성 배정 수정' })
  @ApiOkResponse({ type: PraiseLineupAssignmentDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupAssignmentIdParamDto,
    @Body() body: PatchPraiseLineupAssignmentBodyDto,
  ): Promise<PraiseLineupAssignmentDto> {
    const assignmentId = parseIdString(params.id, 'id');
    await this.praiseLineupAssignmentService.update({
      actorUserId: principal.userId,
      assignmentId,
      userId: body.user_id === undefined ? undefined : parseIdString(body.user_id, 'user_id'),
      part: body.part,
    });
    return this.queryService.getPraiseLineupAssignment(principal.userId, assignmentId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 편성 배정 보관' })
  @ApiOkResponse({ type: DeletePraiseLineupAssignmentResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupAssignmentIdParamDto,
  ): Promise<DeletePraiseLineupAssignmentResponseDto> {
    await this.praiseLineupAssignmentService.archive({
      actorUserId: principal.userId,
      assignmentId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 편성 배정 복원' })
  @ApiOkResponse({ type: PraiseLineupAssignmentDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseLineupAssignmentIdParamDto,
  ): Promise<PraiseLineupAssignmentDto> {
    const assignmentId = parseIdString(params.id, 'id');
    await this.praiseLineupAssignmentService.restore({
      actorUserId: principal.userId,
      assignmentId,
    });
    return this.queryService.getPraiseLineupAssignment(principal.userId, assignmentId);
  }
}

function parseServiceDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function optionalId(
  value: string | null | undefined,
  field: string,
): bigint | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return parseIdString(value, field);
}
