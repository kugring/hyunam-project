import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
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

import {
  CreateManualEditVersionBodyDto,
  PracticeItemVersionDto,
  PracticeRoomItemIdParamDto,
} from './dto/practice.dto';
import { PracticeItemVersionService } from './practice-item-version.service';
import { PracticeQueryService } from './practice-query.service';

@ApiTags('worship-practice-room-items')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/practice-room-items')
export class PracticeRoomItemsController {
  constructor(
    private readonly practiceItemVersionService: PracticeItemVersionService,
    private readonly practiceQueryService: PracticeQueryService,
  ) {}

  @Post(':itemId/versions')
  @ApiOperation({ summary: '곡 정보·악보 MANUAL_EDIT 버전 생성' })
  @ApiOkResponse({ type: PracticeItemVersionDto })
  async createVersion(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomItemIdParamDto,
    @Body() body: CreateManualEditVersionBodyDto,
  ): Promise<PracticeItemVersionDto> {
    const created = await this.practiceItemVersionService.createManualEdit({
      actorUserId: principal.userId,
      practiceRoomItemId: parseIdString(params.itemId, 'itemId'),
      expectedCurrentVersionId: parseIdString(
        body.expected_current_version_id,
        'expected_current_version_id',
      ),
      sortOrder: body.sort_order,
      performanceKey: body.performance_key,
      tempoNote: body.tempo_note,
      repeatNote: body.repeat_note,
      itemNote: body.item_note,
      sourceFileId:
        body.source_file_id === undefined || body.source_file_id === null
          ? body.source_file_id
          : parseIdString(body.source_file_id, 'source_file_id'),
    });
    return this.practiceQueryService.getVersion(created.id);
  }
}
