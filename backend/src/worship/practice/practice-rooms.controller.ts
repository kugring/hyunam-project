import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import { PracticeRoomGuard, RequirePracticeRoomAccess } from '../access';
import {
  ClosePracticeRoomResponseDto,
  CreatePracticeRoomBodyDto,
  ImportSetlistChangesBodyDto,
  ImportSetlistChangesResponseDto,
  PracticeRoomDto,
  PracticeRoomIdParamDto,
  PracticeSetlistChangesResponseDto,
  PreviousPracticeChoiceDto,
} from './dto/practice.dto';
import { PracticeQueryService } from './practice-query.service';
import { PracticeRoomCloseService } from './practice-room-close.service';
import { PracticeRoomService } from './practice-room.service';
import { PracticeSetlistSyncService } from './practice-setlist-sync.service';
import type { PreviousPracticeChoice } from './previous-practice';

@ApiTags('worship-practice-rooms')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/practice-rooms')
export class PracticeRoomsController {
  constructor(
    private readonly practiceQueryService: PracticeQueryService,
    private readonly practiceRoomService: PracticeRoomService,
    private readonly practiceSetlistSyncService: PracticeSetlistSyncService,
    private readonly practiceRoomCloseService: PracticeRoomCloseService,
  ) {}

  @Post()
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('create')
  @ApiOperation({ summary: '콘티 전체 연습방 생성·곡별 v1 스냅샷' })
  @ApiOkResponse({ type: PracticeRoomDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreatePracticeRoomBodyDto,
  ): Promise<PracticeRoomDto> {
    const created = await this.practiceRoomService.open({
      actorUserId: principal.userId,
      praiseSetlistId: optionalId(body.praise_setlist_id, 'praise_setlist_id'),
      choirSetlistId: optionalId(body.choir_setlist_id, 'choir_setlist_id'),
      previousPracticeChoices: (body.previous_practice_choices ?? []).map(toPreviousChoice),
    });
    return this.practiceQueryService.getRoom(created.id);
  }

  @Get(':id')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('room', 'id')
  @ApiOperation({ summary: '방·곡·현재 버전·참가자·합성 목록' })
  @ApiOkResponse({ type: PracticeRoomDto })
  getOne(@Param() params: PracticeRoomIdParamDto): Promise<PracticeRoomDto> {
    return this.practiceQueryService.getRoom(parseIdString(params.id, 'id'));
  }

  @Get(':id/setlist-changes')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('room', 'id')
  @ApiOperation({ summary: '원본 콘티와 연습방 스냅샷 차이 미리보기' })
  @ApiOkResponse({ type: PracticeSetlistChangesResponseDto })
  async previewChanges(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomIdParamDto,
  ): Promise<PracticeSetlistChangesResponseDto> {
    const changes = await this.practiceSetlistSyncService.preview({
      actorUserId: principal.userId,
      practiceRoomId: parseIdString(params.id, 'id'),
    });
    return {
      changes: changes.map((change) => ({
        change_type: change.changeType,
        practice_room_item_id: change.practiceRoomItemId?.toString() ?? null,
        praise_setlist_item_id: change.praiseSetlistItemId?.toString() ?? null,
        choir_setlist_piece_id: change.choirSetlistPieceId?.toString() ?? null,
        title: change.title,
      })),
      expected_change_count: changes.length,
    };
  }

  @Post(':id/import-setlist-changes')
  @HttpCode(200)
  @ApiOperation({ summary: '확인된 콘티 변경 명시적 가져오기' })
  @ApiOkResponse({ type: ImportSetlistChangesResponseDto })
  async importChanges(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomIdParamDto,
    @Body() body: ImportSetlistChangesBodyDto,
  ): Promise<ImportSetlistChangesResponseDto> {
    return this.practiceSetlistSyncService.import({
      actorUserId: principal.userId,
      practiceRoomId: parseIdString(params.id, 'id'),
      expectedChangeCount: body.expected_change_count,
    });
  }

  @Post(':id/close')
  @HttpCode(200)
  @ApiOperation({ summary: '방 종료·활성 곡별 FINAL 합성 요청' })
  @ApiOkResponse({ type: ClosePracticeRoomResponseDto })
  async close(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomIdParamDto,
  ): Promise<ClosePracticeRoomResponseDto> {
    const closed = await this.practiceRoomCloseService.close({
      actorUserId: principal.userId,
      practiceRoomId: parseIdString(params.id, 'id'),
    });
    return {
      practice_room_id: closed.practiceRoomId.toString(),
      closed_at: closed.closedAt.toISOString(),
      requested_final_count: closed.requestedFinalCount,
      skipped_without_score_count: closed.skippedWithoutScoreCount,
    };
  }
}

function optionalId(value: string | null | undefined, field: string): bigint | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return parseIdString(value, field);
}

function toPreviousChoice(choice: PreviousPracticeChoiceDto): PreviousPracticeChoice {
  return {
    praiseSetlistItemId: optionalId(choice.praise_setlist_item_id, 'praise_setlist_item_id'),
    choirSetlistPieceId: optionalId(choice.choir_setlist_piece_id, 'choir_setlist_piece_id'),
    previousVersionId: parseIdString(choice.previous_version_id, 'previous_version_id'),
  };
}
