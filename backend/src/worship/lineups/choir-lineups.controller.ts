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

import { ChoirAccessGuard, RequireChoirAccess } from '../access';
import { ChoirLineupAssignmentService } from './choir-lineup-assignment.service';
import { ChoirLineupService } from './choir-lineup.service';
import {
  ChoirIdParamDto,
  ChoirLineupAssignmentDto,
  ChoirLineupAssignmentIdParamDto,
  ChoirLineupDto,
  ChoirLineupIdParamDto,
  ChoirLineupListResponseDto,
  CreateChoirLineupAssignmentBodyDto,
  CreateChoirLineupBodyDto,
  DeleteChoirLineupAssignmentResponseDto,
  DeleteChoirLineupResponseDto,
  ListChoirLineupsQueryDto,
  PatchChoirLineupAssignmentBodyDto,
  PatchChoirLineupBodyDto,
} from './dto/choir-lineups.dto';
import { WorshipLineupQueryService } from './worship-lineup-query.service';

@ApiTags('worship-choir-lineups')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/choirs')
export class ChoirLineupsNestedController {
  constructor(
    private readonly queryService: WorshipLineupQueryService,
    private readonly choirLineupService: ChoirLineupService,
  ) {}

  @Get(':id/lineups')
  @UseGuards(ChoirAccessGuard)
  @RequireChoirAccess('id')
  @ApiOperation({ summary: '성가대 편성 목록' })
  @ApiOkResponse({ type: ChoirLineupListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
    @Query() query: ListChoirLineupsQueryDto,
  ): Promise<ChoirLineupListResponseDto> {
    return this.queryService.listChoirLineups({
      actorUserId: principal.userId,
      choirId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/lineups')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @ApiOperation({ summary: '성가대 편성 생성' })
  @ApiOkResponse({ type: ChoirLineupDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
    @Body() body: CreateChoirLineupBodyDto,
  ): Promise<ChoirLineupDto> {
    const created = await this.choirLineupService.create({
      actorUserId: principal.userId,
      choirId: parseIdString(params.id, 'id'),
      serviceDate: parseServiceDate(body.service_date),
      status: body.status,
      serviceOccurrenceId: optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      note: body.note,
    });
    return this.queryService.getChoirLineup(principal.userId, created.id);
  }
}

@ApiTags('worship-choir-lineups')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/choir-lineups')
export class ChoirLineupsController {
  constructor(
    private readonly queryService: WorshipLineupQueryService,
    private readonly choirLineupService: ChoirLineupService,
    private readonly choirLineupAssignmentService: ChoirLineupAssignmentService,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: '성가대 편성 상세·배정' })
  @ApiOkResponse({ type: ChoirLineupDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupIdParamDto,
  ): Promise<ChoirLineupDto> {
    return this.queryService.getChoirLineup(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: '성가대 편성 수정·확정' })
  @ApiOkResponse({ type: ChoirLineupDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupIdParamDto,
    @Body() body: PatchChoirLineupBodyDto,
  ): Promise<ChoirLineupDto> {
    const lineupId = parseIdString(params.id, 'id');
    await this.choirLineupService.update({
      actorUserId: principal.userId,
      choirLineupId: lineupId,
      serviceDate:
        body.service_date === undefined ? undefined : parseServiceDate(body.service_date),
      status: body.status,
      serviceOccurrenceId:
        body.service_occurrence_id === undefined
          ? undefined
          : optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      note: body.note,
    });
    return this.queryService.getChoirLineup(principal.userId, lineupId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 편성 보관' })
  @ApiOkResponse({ type: DeleteChoirLineupResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupIdParamDto,
  ): Promise<DeleteChoirLineupResponseDto> {
    await this.choirLineupService.archive({
      actorUserId: principal.userId,
      choirLineupId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 편성 복원' })
  @ApiOkResponse({ type: ChoirLineupDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupIdParamDto,
  ): Promise<ChoirLineupDto> {
    const lineupId = parseIdString(params.id, 'id');
    await this.choirLineupService.restore({
      actorUserId: principal.userId,
      choirLineupId: lineupId,
    });
    return this.queryService.getChoirLineup(principal.userId, lineupId);
  }

  @Post(':id/assignments')
  @ApiOperation({ summary: '성가대 편성 배정 추가' })
  @ApiOkResponse({ type: ChoirLineupAssignmentDto })
  async addAssignment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupIdParamDto,
    @Body() body: CreateChoirLineupAssignmentBodyDto,
  ): Promise<ChoirLineupAssignmentDto> {
    const created = await this.choirLineupAssignmentService.add({
      actorUserId: principal.userId,
      choirLineupId: parseIdString(params.id, 'id'),
      userId: parseIdString(body.user_id, 'user_id'),
      voicePart: body.voice_part,
    });
    return this.queryService.getChoirLineupAssignment(principal.userId, created.id);
  }
}

@ApiTags('worship-choir-lineups')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/choir-lineup-assignments')
export class ChoirLineupAssignmentsController {
  constructor(
    private readonly queryService: WorshipLineupQueryService,
    private readonly choirLineupAssignmentService: ChoirLineupAssignmentService,
  ) {}

  @Patch(':id')
  @ApiOperation({ summary: '성가대 편성 배정 수정' })
  @ApiOkResponse({ type: ChoirLineupAssignmentDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupAssignmentIdParamDto,
    @Body() body: PatchChoirLineupAssignmentBodyDto,
  ): Promise<ChoirLineupAssignmentDto> {
    const assignmentId = parseIdString(params.id, 'id');
    await this.choirLineupAssignmentService.update({
      actorUserId: principal.userId,
      assignmentId,
      userId: body.user_id === undefined ? undefined : parseIdString(body.user_id, 'user_id'),
      voicePart: body.voice_part,
    });
    return this.queryService.getChoirLineupAssignment(principal.userId, assignmentId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 편성 배정 보관' })
  @ApiOkResponse({ type: DeleteChoirLineupAssignmentResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupAssignmentIdParamDto,
  ): Promise<DeleteChoirLineupAssignmentResponseDto> {
    await this.choirLineupAssignmentService.archive({
      actorUserId: principal.userId,
      assignmentId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 편성 배정 복원' })
  @ApiOkResponse({ type: ChoirLineupAssignmentDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirLineupAssignmentIdParamDto,
  ): Promise<ChoirLineupAssignmentDto> {
    const assignmentId = parseIdString(params.id, 'id');
    await this.choirLineupAssignmentService.restore({
      actorUserId: principal.userId,
      assignmentId,
    });
    return this.queryService.getChoirLineupAssignment(principal.userId, assignmentId);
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
