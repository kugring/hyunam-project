import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import { PracticeRoomGuard, RequirePracticeRoomAccess } from '../access';
import { DeleteWorshipResponseDto } from '../teams';
import {
  OpenPracticeRoomBodyDto,
  PracticeRoomDto,
  PracticeRoomIdParamDto,
} from './dto/practice.dto';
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
