import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import {
  RequireWorshipLeader,
  RequireWorshipTeamAccess,
  WorshipLeaderGuard,
  WorshipTeamAccessGuard,
} from '../access';
import { PraiseIdParamDto } from '../praises';
import { DeleteWorshipResponseDto, WorshipTeamIdParamDto } from '../teams';
import { CueService } from './cue.service';
import {
  AddMomentCueBodyDto,
  AddTrackCueBodyDto,
  CopySetListBodyDto,
  CueIdParamDto,
  PatchSetListBodyDto,
  ReorderCuesBodyDto,
  SetCueExitBodyDto,
  SetListDto,
  SetListIdParamDto,
  SetListTemplateListResponseDto,
} from './dto/setlists.dto';
import { SetListQueryService } from './setlist-query.service';
import { SetListService } from './setlist.service';

@ApiTags('worship-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship')
export class SetListsController {
  constructor(
    private readonly queryService: SetListQueryService,
    private readonly setListService: SetListService,
    private readonly cueService: CueService,
  ) {}

  @Get('praises/:praiseId/setlist')
  @ApiOperation({ summary: '예배 콘티 조회' })
  @ApiOkResponse({ type: SetListDto })
  getByPraise(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<SetListDto> {
    return this.queryService.getByPraise(
      principal.userId,
      parseIdString(params.praiseId, 'praiseId'),
    ) as Promise<SetListDto>;
  }

  @Patch('setlists/:setlistId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @ApiOperation({ summary: '콘티 수정 (인도자)' })
  @ApiOkResponse({ type: SetListDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SetListIdParamDto,
    @Body() body: PatchSetListBodyDto,
  ): Promise<SetListDto> {
    const setListId = parseIdString(params.setlistId, 'setlistId');
    await this.setListService.update({
      actorUserId: principal.userId,
      setListId,
      title: body.title,
      note: body.note,
    });
    return this.queryService.getSetList(principal.userId, setListId) as Promise<SetListDto>;
  }

  @Post('setlists/:setlistId/cues')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @ApiOperation({ summary: '곡 Cue 추가 (인도자)' })
  @ApiOkResponse({ type: SetListDto })
  async addTrack(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SetListIdParamDto,
    @Body() body: AddTrackCueBodyDto,
  ): Promise<SetListDto> {
    const setListId = parseIdString(params.setlistId, 'setlistId');
    await this.cueService.addTrack({
      actorUserId: principal.userId,
      setListId,
      songId: parseIdString(body.song_id, 'song_id'),
      renditionId:
        body.rendition_id === undefined || body.rendition_id === null
          ? null
          : parseIdString(body.rendition_id, 'rendition_id'),
      performanceKey: body.performance_key,
      durationSeconds: body.duration_seconds,
      note: body.note,
    });
    return this.queryService.getSetList(principal.userId, setListId) as Promise<SetListDto>;
  }

  @Post('setlists/:setlistId/moments')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @ApiOperation({ summary: '멘트·기도·구역 Cue 추가 (인도자)' })
  @ApiOkResponse({ type: SetListDto })
  async addMoment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SetListIdParamDto,
    @Body() body: AddMomentCueBodyDto,
  ): Promise<SetListDto> {
    const setListId = parseIdString(params.setlistId, 'setlistId');
    await this.cueService.addMoment({
      actorUserId: principal.userId,
      setListId,
      momentType: body.moment_type,
      content: body.content,
      assignedUserId:
        body.assigned_user_id === undefined || body.assigned_user_id === null
          ? null
          : parseIdString(body.assigned_user_id, 'assigned_user_id'),
      durationSeconds: body.duration_seconds,
      note: body.note,
    });
    return this.queryService.getSetList(principal.userId, setListId) as Promise<SetListDto>;
  }

  @Patch('setlists/:setlistId/cues/:cueId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @ApiOperation({ summary: '넘김 약속 설정 (인도자)' })
  @ApiOkResponse({ type: SetListDto })
  async setExit(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CueIdParamDto,
    @Body() body: SetCueExitBodyDto,
  ): Promise<SetListDto> {
    const setListId = parseIdString(params.setlistId, 'setlistId');
    await this.cueService.setExit({
      actorUserId: principal.userId,
      setListId,
      cueId: parseIdString(params.cueId, 'cueId'),
      exitType: body.exit_type,
      exitKey: body.exit_key,
      exitNote: body.exit_note,
    });
    return this.queryService.getSetList(principal.userId, setListId) as Promise<SetListDto>;
  }

  @Delete('setlists/:setlistId/cues/:cueId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cue 제외 (인도자). 종속 진행표도 함께 접는다' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async removeCue(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CueIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.cueService.remove(
      {
        actorUserId: principal.userId,
        setListId: parseIdString(params.setlistId, 'setlistId'),
        cueId: parseIdString(params.cueId, 'cueId'),
      },
      new Date(),
    );
    return { deleted: true };
  }

  @Post('setlists/:setlistId/cues/reorder')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @HttpCode(200)
  @ApiOperation({
    summary: '일괄 재배열 (인도자). 곡과 멘트를 가리지 않고 활성 Cue 전체를 받는다',
  })
  @ApiOkResponse({ type: SetListDto })
  async reorder(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SetListIdParamDto,
    @Body() body: ReorderCuesBodyDto,
  ): Promise<SetListDto> {
    const setListId = parseIdString(params.setlistId, 'setlistId');
    await this.cueService.reorder({
      actorUserId: principal.userId,
      setListId,
      orderedIds: body.ordered_ids.map((id) => parseIdString(id, 'ordered_ids')),
      expectedItemCount: body.expected_item_count,
    });
    return this.queryService.getSetList(principal.userId, setListId) as Promise<SetListDto>;
  }

  @Post('setlists/:setlistId/copy')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @ApiOperation({ summary: '템플릿·과거 콘티 가져오기 (인도자). 깊은 복사다' })
  @ApiOkResponse({ type: SetListDto })
  async copy(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SetListIdParamDto,
    @Body() body: CopySetListBodyDto,
  ): Promise<SetListDto> {
    const created = await this.setListService.copyFrom({
      actorUserId: principal.userId,
      sourceSetListId: parseIdString(params.setlistId, 'setlistId'),
      praiseId:
        body.praise_id === undefined || body.praise_id === null
          ? null
          : parseIdString(body.praise_id, 'praise_id'),
      title: body.title,
    });
    return this.queryService.getSetList(
      principal.userId,
      created.setListId,
    ) as Promise<SetListDto>;
  }

  @Get('teams/:id/setlist-templates')
  @UseGuards(WorshipTeamAccessGuard)
  @RequireWorshipTeamAccess('id')
  @ApiOperation({ summary: '재사용 템플릿 목록 (praise_id가 NULL인 콘티)' })
  @ApiOkResponse({ type: SetListTemplateListResponseDto })
  listTemplates(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
  ): Promise<SetListTemplateListResponseDto> {
    return this.queryService.listTemplates(
      principal.userId,
      parseIdString(params.id, 'id'),
    ) as Promise<SetListTemplateListResponseDto>;
  }
}
