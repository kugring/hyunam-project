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
  AddTrackStepBodyDto,
  CopySetListBodyDto,
  CueIdParamDto,
  PatchSetListBodyDto,
  PatchTrackStepBodyDto,
  ReorderCuesBodyDto,
  ReorderTrackStepsBodyDto,
  SetCueExitBodyDto,
  SetListDto,
  SetListIdParamDto,
  SetListTemplateListResponseDto,
  TrackStepIdParamDto,
} from './dto/setlists.dto';
import { SetListQueryService } from './setlist-query.service';
import { SetListService } from './setlist.service';
import { TrackStepService } from './track-step.service';

@ApiTags('worship-setlists')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship')
export class SetListsController {
  constructor(
    private readonly queryService: SetListQueryService,
    private readonly setListService: SetListService,
    private readonly cueService: CueService,
    private readonly trackStepService: TrackStepService,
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
  /*
   * 진행표(TrackStep) — 곡 안의 진행 한 줄. INTRO ×1 → A ×1 → B ×2 처럼 쌓인다.
   *
   * Cue와 마찬가지로 순서 변경은 개별 PATCH가 아니라 배치다. 활성 `(cue_id, sort_order)`
   * 유일 제약이 중간 상태를 거부하기 때문이다.
   */
  @Post('setlists/:setlistId/cues/:cueId/track-steps')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @ApiOperation({ summary: '진행표 줄 추가 (인도자)' })
  @ApiOkResponse({ type: SetListDto })
  async addTrackStep(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CueIdParamDto,
    @Body() body: AddTrackStepBodyDto,
  ): Promise<SetListDto> {
    await this.trackStepService.add({
      actorUserId: principal.userId,
      cueId: parseIdString(params.cueId, 'cueId'),
      partId:
        body.part_id === undefined || body.part_id === null
          ? null
          : parseIdString(body.part_id, 'part_id'),
      label: body.label,
      repeatCount: body.repeat_count,
      note: body.note,
    });
    return this.queryService.getSetList(
      principal.userId,
      parseIdString(params.setlistId, 'setlistId'),
    ) as Promise<SetListDto>;
  }

  @Patch('setlists/:setlistId/cues/:cueId/track-steps/:stepId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @ApiOperation({ summary: '진행표 줄 수정 (인도자)' })
  @ApiOkResponse({ type: SetListDto })
  async patchTrackStep(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: TrackStepIdParamDto,
    @Body() body: PatchTrackStepBodyDto,
  ): Promise<SetListDto> {
    await this.trackStepService.update({
      actorUserId: principal.userId,
      cueId: parseIdString(params.cueId, 'cueId'),
      trackStepId: parseIdString(params.stepId, 'stepId'),
      partId:
        body.part_id === undefined || body.part_id === null
          ? null
          : parseIdString(body.part_id, 'part_id'),
      label: body.label,
      repeatCount: body.repeat_count,
      note: body.note,
    });
    return this.queryService.getSetList(
      principal.userId,
      parseIdString(params.setlistId, 'setlistId'),
    ) as Promise<SetListDto>;
  }

  @Delete('setlists/:setlistId/cues/:cueId/track-steps/:stepId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @HttpCode(200)
  @ApiOperation({ summary: '진행표 줄 삭제 (인도자)' })
  @ApiOkResponse({ type: SetListDto })
  async deleteTrackStep(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: TrackStepIdParamDto,
  ): Promise<SetListDto> {
    await this.trackStepService.remove(
      {
        actorUserId: principal.userId,
        cueId: parseIdString(params.cueId, 'cueId'),
        trackStepId: parseIdString(params.stepId, 'stepId'),
      },
      new Date(),
    );
    return this.queryService.getSetList(
      principal.userId,
      parseIdString(params.setlistId, 'setlistId'),
    ) as Promise<SetListDto>;
  }

  @Post('setlists/:setlistId/cues/:cueId/track-steps/reorder')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('setList', 'setlistId')
  @HttpCode(200)
  @ApiOperation({ summary: '진행표 일괄 재배열 (인도자). 어긋나면 409' })
  @ApiOkResponse({ type: SetListDto })
  async reorderTrackSteps(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CueIdParamDto,
    @Body() body: ReorderTrackStepsBodyDto,
  ): Promise<SetListDto> {
    await this.trackStepService.reorder({
      actorUserId: principal.userId,
      cueId: parseIdString(params.cueId, 'cueId'),
      orderedIds: body.ordered_ids.map((id) => parseIdString(id, 'ordered_ids')),
      expectedItemCount: body.expected_item_count,
    });
    return this.queryService.getSetList(
      principal.userId,
      parseIdString(params.setlistId, 'setlistId'),
    ) as Promise<SetListDto>;
  }
}
