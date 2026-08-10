import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import { PracticeRoomGuard, RequirePracticeRoomAccess } from '../access';
import { DeleteWorshipResponseDto } from '../teams';
import {
  ImportSetListChangesBodyDto,
  ImportSetListChangesResponseDto,
  OpenPracticeRoomBodyDto,
  PracticeRoomDto,
  PracticeRoomIdParamDto,
  PracticeSetListChangeListResponseDto,
} from './dto/practice.dto';
import { PracticeChangesService } from './practice-changes.service';
import { PracticeQueryService } from './practice-query.service';
import { PracticeRoomService } from './practice-room.service';

@ApiTags('worship-practice')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/practice-rooms')
export class PracticeRoomsController {
  constructor(
    private readonly queryService: PracticeQueryService,
    private readonly practiceRoomService: PracticeRoomService,
    private readonly changesService: PracticeChangesService,
  ) {}

  @Post()
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('create')
  @ApiOperation({ summary: '연습방 열기 (인도자). kind=TRACK인 Cue만 스냅샷한다' })
  @ApiOkResponse({ type: PracticeRoomDto })
  async open(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: OpenPracticeRoomBodyDto,
  ): Promise<PracticeRoomDto> {
    const created = await this.practiceRoomService.open(
      {
        actorUserId: principal.userId,
        setListId: parseIdString(body.set_list_id, 'set_list_id'),
      },
      new Date(),
    );
    return this.queryService.getRoom(
      principal.userId,
      created.practiceRoomId,
    ) as Promise<PracticeRoomDto>;
  }

  @Get(':id')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('room', 'id')
  @ApiOperation({ summary: '연습방 상세 (팀 구성원 참가)' })
  @ApiOkResponse({ type: PracticeRoomDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomIdParamDto,
  ): Promise<PracticeRoomDto> {
    return this.queryService.getRoom(
      principal.userId,
      parseIdString(params.id, 'id'),
    ) as Promise<PracticeRoomDto>;
  }

  @Get(':id/setlist-changes')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('room', 'id')
  @ApiOperation({ summary: '원본 콘티와 스냅샷 차이 미리보기 (조회만, 데이터를 바꾸지 않는다)' })
  @ApiOkResponse({ type: PracticeSetListChangeListResponseDto })
  previewChanges(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomIdParamDto,
  ): Promise<PracticeSetListChangeListResponseDto> {
    return this.changesService.preview(
      principal.userId,
      parseIdString(params.id, 'id'),
    ) as Promise<PracticeSetListChangeListResponseDto>;
  }

  /**
   * Guard를 걸지 않는다. 참가 판정이 아니라 **인도자 판정**이고, 그건 서비스가
   * 방→콘티→팀을 이미 타고 올라가며 한다. 참가 Guard를 얹으면 "들어올 수 있으면
   * 가져올 수 있다"로 읽힌다.
   */
  @Post(':id/import-setlist-changes')
  @HttpCode(200)
  @ApiOperation({ summary: '확인한 콘티 변경 가져오기 (인도자). 어긋나면 409' })
  @ApiOkResponse({ type: ImportSetListChangesResponseDto })
  importChanges(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomIdParamDto,
    @Body() body: ImportSetListChangesBodyDto,
  ): Promise<ImportSetListChangesResponseDto> {
    return this.changesService.import(
      {
        actorUserId: principal.userId,
        practiceRoomId: parseIdString(params.id, 'id'),
        expectedChangeCount: body.expected_change_count,
      },
      new Date(),
    );
  }

  @Post(':id/close')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('room', 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '연습방 닫기 (인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async close(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.practiceRoomService.close(
      { actorUserId: principal.userId, practiceRoomId: parseIdString(params.id, 'id') },
      new Date(),
    );
    return { deleted: true };
  }
}
