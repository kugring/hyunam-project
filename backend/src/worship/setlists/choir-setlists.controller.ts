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
import { ChoirSetlistPieceService } from './choir-setlist-piece.service';
import { ChoirSetlistService } from './choir-setlist.service';
import {
  ChoirIdParamDto,
  ChoirSetlistDto,
  ChoirSetlistIdParamDto,
  ChoirSetlistListResponseDto,
  ChoirSetlistPieceDto,
  ChoirSetlistPieceIdParamDto,
  CreateChoirSetlistBodyDto,
  CreateChoirSetlistPieceBodyDto,
  DeleteChoirSetlistPieceResponseDto,
  DeleteChoirSetlistResponseDto,
  ListChoirSetlistsQueryDto,
  PatchChoirSetlistBodyDto,
  PatchChoirSetlistPieceBodyDto,
  ReorderChoirSetlistPiecesBodyDto,
} from './dto/choir-setlists.dto';
import { WorshipSetlistQueryService } from './worship-setlist-query.service';

@ApiTags('worship-choir-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/choirs')
export class ChoirSetlistsNestedController {
  constructor(
    private readonly queryService: WorshipSetlistQueryService,
    private readonly choirSetlistService: ChoirSetlistService,
  ) {}

  @Get(':id/setlists')
  @UseGuards(ChoirAccessGuard)
  @RequireChoirAccess('id')
  @ApiOperation({ summary: '성가대 콘티 목록' })
  @ApiOkResponse({ type: ChoirSetlistListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
    @Query() query: ListChoirSetlistsQueryDto,
  ): Promise<ChoirSetlistListResponseDto> {
    return this.queryService.listChoirSetlists({
      actorUserId: principal.userId,
      choirId: parseIdString(params.id, 'id'),
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':id/setlists')
  @UseGuards(OrganizationScopeGuard)
  @RequireOrganizationManagement(PermissionScopeType.CHOIR, 'id')
  @ApiOperation({ summary: '성가대 콘티 생성' })
  @ApiOkResponse({ type: ChoirSetlistDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirIdParamDto,
    @Body() body: CreateChoirSetlistBodyDto,
  ): Promise<ChoirSetlistDto> {
    const created = await this.choirSetlistService.create({
      actorUserId: principal.userId,
      choirId: parseIdString(params.id, 'id'),
      title: body.title,
      serviceDate: parseServiceDate(body.service_date),
      serviceOccurrenceId: optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      note: body.note,
    });
    return this.queryService.getChoirSetlist(principal.userId, created.id);
  }
}

@ApiTags('worship-choir-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/choir-setlists')
export class ChoirSetlistsController {
  constructor(
    private readonly queryService: WorshipSetlistQueryService,
    private readonly choirSetlistService: ChoirSetlistService,
    private readonly choirSetlistPieceService: ChoirSetlistPieceService,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: '성가대 콘티 상세·곡목' })
  @ApiOkResponse({ type: ChoirSetlistDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistIdParamDto,
  ): Promise<ChoirSetlistDto> {
    return this.queryService.getChoirSetlist(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: '성가대 콘티 수정' })
  @ApiOkResponse({ type: ChoirSetlistDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistIdParamDto,
    @Body() body: PatchChoirSetlistBodyDto,
  ): Promise<ChoirSetlistDto> {
    const setlistId = parseIdString(params.id, 'id');
    await this.choirSetlistService.update({
      actorUserId: principal.userId,
      choirSetlistId: setlistId,
      title: body.title,
      serviceDate:
        body.service_date === undefined ? undefined : parseServiceDate(body.service_date),
      serviceOccurrenceId:
        body.service_occurrence_id === undefined
          ? undefined
          : optionalId(body.service_occurrence_id, 'service_occurrence_id'),
      note: body.note,
    });
    return this.queryService.getChoirSetlist(principal.userId, setlistId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 콘티 보관' })
  @ApiOkResponse({ type: DeleteChoirSetlistResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistIdParamDto,
  ): Promise<DeleteChoirSetlistResponseDto> {
    await this.choirSetlistService.archive({
      actorUserId: principal.userId,
      choirSetlistId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 콘티 복원' })
  @ApiOkResponse({ type: ChoirSetlistDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistIdParamDto,
  ): Promise<ChoirSetlistDto> {
    const setlistId = parseIdString(params.id, 'id');
    await this.choirSetlistService.restore({
      actorUserId: principal.userId,
      choirSetlistId: setlistId,
    });
    return this.queryService.getChoirSetlist(principal.userId, setlistId);
  }

  @Post(':id/pieces')
  @ApiOperation({ summary: '성가대 콘티 곡목 추가' })
  @ApiOkResponse({ type: ChoirSetlistPieceDto })
  async addPiece(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistIdParamDto,
    @Body() body: CreateChoirSetlistPieceBodyDto,
  ): Promise<ChoirSetlistPieceDto> {
    const created = await this.choirSetlistPieceService.add({
      actorUserId: principal.userId,
      choirSetlistId: parseIdString(params.id, 'id'),
      title: body.title,
      sortOrder: body.sort_order,
      durationSeconds: body.duration_seconds,
      scoreFileId: optionalId(body.score_file_id, 'score_file_id'),
      note: body.note,
    });
    return this.queryService.getChoirSetlistPiece(principal.userId, created.id);
  }

  @Post(':id/pieces/reorder')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 콘티 곡목 순서 일괄 재배열' })
  @ApiOkResponse({ type: ChoirSetlistDto })
  async reorderPieces(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistIdParamDto,
    @Body() body: ReorderChoirSetlistPiecesBodyDto,
  ): Promise<ChoirSetlistDto> {
    const setlistId = parseIdString(params.id, 'id');
    await this.choirSetlistPieceService.reorder({
      actorUserId: principal.userId,
      choirSetlistId: setlistId,
      orderedIds: body.ordered_ids.map((id) => parseIdString(id, 'ordered_ids')),
      expectedItemCount: body.expected_item_count,
    });
    return this.queryService.getChoirSetlist(principal.userId, setlistId);
  }
}

@ApiTags('worship-choir-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/choir-setlist-pieces')
export class ChoirSetlistPiecesController {
  constructor(
    private readonly queryService: WorshipSetlistQueryService,
    private readonly choirSetlistPieceService: ChoirSetlistPieceService,
  ) {}

  @Patch(':id')
  @ApiOperation({ summary: '성가대 콘티 곡목 수정' })
  @ApiOkResponse({ type: ChoirSetlistPieceDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistPieceIdParamDto,
    @Body() body: PatchChoirSetlistPieceBodyDto,
  ): Promise<ChoirSetlistPieceDto> {
    const pieceId = parseIdString(params.id, 'id');
    await this.choirSetlistPieceService.update({
      actorUserId: principal.userId,
      choirSetlistPieceId: pieceId,
      title: body.title,
      sortOrder: body.sort_order,
      durationSeconds: body.duration_seconds,
      scoreFileId:
        body.score_file_id === undefined
          ? undefined
          : optionalId(body.score_file_id, 'score_file_id'),
      note: body.note,
    });
    return this.queryService.getChoirSetlistPiece(principal.userId, pieceId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 콘티 곡목 보관' })
  @ApiOkResponse({ type: DeleteChoirSetlistPieceResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistPieceIdParamDto,
  ): Promise<DeleteChoirSetlistPieceResponseDto> {
    await this.choirSetlistPieceService.archive({
      actorUserId: principal.userId,
      choirSetlistPieceId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '성가대 콘티 곡목 복원' })
  @ApiOkResponse({ type: ChoirSetlistPieceDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChoirSetlistPieceIdParamDto,
  ): Promise<ChoirSetlistPieceDto> {
    const pieceId = parseIdString(params.id, 'id');
    await this.choirSetlistPieceService.restore({
      actorUserId: principal.userId,
      choirSetlistPieceId: pieceId,
    });
    return this.queryService.getChoirSetlistPiece(principal.userId, pieceId);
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
