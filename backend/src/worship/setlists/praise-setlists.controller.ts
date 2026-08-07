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
  CreatePraiseSetlistBodyDto,
  CreatePraiseSetlistItemBodyDto,
  DeletePraiseSetlistItemResponseDto,
  DeletePraiseSetlistResponseDto,
  ListPraiseSetlistsQueryDto,
  PatchPraiseSetlistBodyDto,
  PatchPraiseSetlistItemBodyDto,
  PraiseIdParamDto,
  PraiseSetlistDto,
  PraiseSetlistIdParamDto,
  PraiseSetlistItemDto,
  PraiseSetlistItemIdParamDto,
  PraiseSetlistListResponseDto,
  ReorderPraiseSetlistItemsBodyDto,
} from './dto/praise-setlists.dto';
import { PraiseSetlistItemService } from './praise-setlist-item.service';
import { PraiseSetlistService } from './praise-setlist.service';
import { WorshipSetlistQueryService } from './worship-setlist-query.service';

@ApiTags('worship-praise-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/praises')
export class PraiseSetlistsNestedController {
  constructor(
    private readonly queryService: WorshipSetlistQueryService,
    private readonly praiseSetlistService: PraiseSetlistService,
  ) {}

  @Get(':id/setlists')
  @UseGuards(PraiseAccessGuard)
  @RequirePraiseAccess('id')
  @ApiOperation({ summary: '찬양팀 콘티 목록' })
  @ApiOkResponse({ type: PraiseSetlistListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Query() query: ListPraiseSetlistsQueryDto,
  ): Promise<PraiseSetlistListResponseDto> {
    return this.queryService.listPraiseSetlists({
      actorUserId: principal.userId,
      praiseId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/setlists')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.PRAISE, 'id')
  @ApiOperation({ summary: '찬양팀 콘티 생성' })
  @ApiOkResponse({ type: PraiseSetlistDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Body() body: CreatePraiseSetlistBodyDto,
  ): Promise<PraiseSetlistDto> {
    const created = await this.praiseSetlistService.create({
      actorUserId: principal.userId,
      praiseId: parseIdString(params.id, 'id'),
      title: body.title,
      serviceDate: parseServiceDate(body.service_date),
      serviceOccurrenceId: optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      scriptureReference: body.scripture_reference,
      theme: body.theme,
      leaderNote: body.leader_note,
    });
    return this.queryService.getPraiseSetlist(principal.userId, created.id);
  }
}

@ApiTags('worship-praise-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/praise-setlists')
export class PraiseSetlistsController {
  constructor(
    private readonly queryService: WorshipSetlistQueryService,
    private readonly praiseSetlistService: PraiseSetlistService,
    private readonly praiseSetlistItemService: PraiseSetlistItemService,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: '찬양 콘티 상세·곡' })
  @ApiOkResponse({ type: PraiseSetlistDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistIdParamDto,
  ): Promise<PraiseSetlistDto> {
    return this.queryService.getPraiseSetlist(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: '찬양 콘티 수정' })
  @ApiOkResponse({ type: PraiseSetlistDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistIdParamDto,
    @Body() body: PatchPraiseSetlistBodyDto,
  ): Promise<PraiseSetlistDto> {
    const setlistId = parseIdString(params.id, 'id');
    await this.praiseSetlistService.update({
      actorUserId: principal.userId,
      praiseSetlistId: setlistId,
      title: body.title,
      serviceDate:
        body.service_date === undefined ? undefined : parseServiceDate(body.service_date),
      serviceOccurrenceId:
        body.service_occurrence_id === undefined
          ? undefined
          : optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      scriptureReference: body.scripture_reference,
      theme: body.theme,
      leaderNote: body.leader_note,
    });
    return this.queryService.getPraiseSetlist(principal.userId, setlistId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 콘티 보관' })
  @ApiOkResponse({ type: DeletePraiseSetlistResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistIdParamDto,
  ): Promise<DeletePraiseSetlistResponseDto> {
    await this.praiseSetlistService.archive({
      actorUserId: principal.userId,
      praiseSetlistId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 콘티 복원' })
  @ApiOkResponse({ type: PraiseSetlistDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistIdParamDto,
  ): Promise<PraiseSetlistDto> {
    const setlistId = parseIdString(params.id, 'id');
    await this.praiseSetlistService.restore({
      actorUserId: principal.userId,
      praiseSetlistId: setlistId,
    });
    return this.queryService.getPraiseSetlist(principal.userId, setlistId);
  }

  @Post(':id/items')
  @ApiOperation({ summary: '찬양 콘티 곡 추가' })
  @ApiOkResponse({ type: PraiseSetlistItemDto })
  async addItem(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistIdParamDto,
    @Body() body: CreatePraiseSetlistItemBodyDto,
  ): Promise<PraiseSetlistItemDto> {
    const created = await this.praiseSetlistItemService.add({
      actorUserId: principal.userId,
      praiseSetlistId: parseIdString(params.id, 'id'),
      songId: parseIdString(body.song_id, 'song_id'),
      sortOrder: body.sort_order,
      performanceKey: body.performance_key,
      tempoNote: body.tempo_note,
      repeatNote: body.repeat_note,
      durationSeconds: body.duration_seconds,
      sourceScoreFileId: optionalId(body.source_score_file_id, 'source_score_file_id'),
    });
    return this.queryService.getPraiseSetlistItem(principal.userId, created.id);
  }

  @Post(':id/items/reorder')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 콘티 곡 순서 일괄 재배열' })
  @ApiOkResponse({ type: PraiseSetlistDto })
  async reorderItems(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistIdParamDto,
    @Body() body: ReorderPraiseSetlistItemsBodyDto,
  ): Promise<PraiseSetlistDto> {
    const setlistId = parseIdString(params.id, 'id');
    await this.praiseSetlistItemService.reorder({
      actorUserId: principal.userId,
      praiseSetlistId: setlistId,
      orderedIds: body.ordered_ids.map((id) => parseIdString(id, 'ordered_ids')),
      expectedItemCount: body.expected_item_count,
    });
    return this.queryService.getPraiseSetlist(principal.userId, setlistId);
  }
}

@ApiTags('worship-praise-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/praise-setlist-items')
export class PraiseSetlistItemsController {
  constructor(
    private readonly queryService: WorshipSetlistQueryService,
    private readonly praiseSetlistItemService: PraiseSetlistItemService,
  ) {}

  @Patch(':id')
  @ApiOperation({ summary: '찬양 콘티 곡 수정' })
  @ApiOkResponse({ type: PraiseSetlistItemDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistItemIdParamDto,
    @Body() body: PatchPraiseSetlistItemBodyDto,
  ): Promise<PraiseSetlistItemDto> {
    const itemId = parseIdString(params.id, 'id');
    await this.praiseSetlistItemService.update({
      actorUserId: principal.userId,
      praiseSetlistItemId: itemId,
      songId: body.song_id === undefined ? undefined : parseIdString(body.song_id, 'song_id'),
      sortOrder: body.sort_order,
      performanceKey: body.performance_key,
      tempoNote: body.tempo_note,
      repeatNote: body.repeat_note,
      durationSeconds: body.duration_seconds,
      sourceScoreFileId:
        body.source_score_file_id === undefined
          ? undefined
          : optionalId(body.source_score_file_id, 'source_score_file_id'),
    });
    return this.queryService.getPraiseSetlistItem(principal.userId, itemId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 콘티 곡 보관' })
  @ApiOkResponse({ type: DeletePraiseSetlistItemResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistItemIdParamDto,
  ): Promise<DeletePraiseSetlistItemResponseDto> {
    await this.praiseSetlistItemService.archive({
      actorUserId: principal.userId,
      praiseSetlistItemId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '찬양 콘티 곡 복원' })
  @ApiOkResponse({ type: PraiseSetlistItemDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseSetlistItemIdParamDto,
  ): Promise<PraiseSetlistItemDto> {
    const itemId = parseIdString(params.id, 'id');
    await this.praiseSetlistItemService.restore({
      actorUserId: principal.userId,
      praiseSetlistItemId: itemId,
    });
    return this.queryService.getPraiseSetlistItem(principal.userId, itemId);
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
