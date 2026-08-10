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
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import {
  RequireWorshipLeader,
  RequireWorshipTeamAccess,
  WorshipLeaderGuard,
  WorshipTeamAccessGuard,
} from '../access';
import { PraiseCommentService } from '../comments';
import { DeleteWorshipResponseDto, WorshipTeamIdParamDto } from '../teams';
import {
  CreatePraiseBodyDto,
  CreatePraiseCommentBodyDto,
  ListPraisesQueryDto,
  PatchPraiseBodyDto,
  PatchPraiseCommentBodyDto,
  PraiseCommentIdParamDto,
  PraiseCommentListResponseDto,
  PraiseDto,
  PraiseIdParamDto,
  MyAssignmentListResponseDto,
  PraiseListResponseDto,
  SetPraiseWordBodyDto,
} from './dto/praises.dto';
import { MyAssignmentQueryService } from './my-assignment-query.service';
import { PraiseQueryService } from './praise-query.service';
import { PraiseService } from './praise.service';

@ApiTags('worship-praises')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship')
export class PraisesController {
  constructor(
    private readonly queryService: PraiseQueryService,
    private readonly praiseService: PraiseService,
    private readonly commentService: PraiseCommentService,
    private readonly myAssignmentQueryService: MyAssignmentQueryService,
  ) {}

  @Get('teams/:id/praises')
  @UseGuards(WorshipTeamAccessGuard)
  @RequireWorshipTeamAccess('id')
  @ApiOperation({ summary: '예배 목록 (월 범위)' })
  @ApiOkResponse({ type: PraiseListResponseDto })
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Query() query: ListPraisesQueryDto,
  ): Promise<PraiseListResponseDto> {
    return this.queryService.listByTeam({
      actorUserId: principal.userId,
      worshipTeamId: parseIdString(params.id, 'id'),
      from: query.from === undefined ? undefined : new Date(query.from),
      to: query.to === undefined ? undefined : new Date(query.to),
    });
  }

  @Post('teams/:id/praises')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('team', 'id')
  @ApiOperation({ summary: '예배 생성 (인도자)' })
  @ApiOkResponse({ type: PraiseDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Body() body: CreatePraiseBodyDto,
  ): Promise<PraiseDto> {
    const created = await this.praiseService.create({
      actorUserId: principal.userId,
      worshipTeamId: parseIdString(params.id, 'id'),
      title: body.title,
      scheduledAt: new Date(body.scheduled_at),
    });
    return this.queryService.getPraise(principal.userId, created.praiseId);
  }

  @Get('praises/:praiseId')
  @ApiOperation({ summary: '예배 상세' })
  @ApiOkResponse({ type: PraiseDto })
  getOne(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<PraiseDto> {
    return this.queryService.getPraise(
      principal.userId,
      parseIdString(params.praiseId, 'praiseId'),
    );
  }

  @Patch('praises/:praiseId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('praise', 'praiseId')
  @ApiOperation({ summary: '예배 날짜·시각 수정 (인도자)' })
  @ApiOkResponse({ type: PraiseDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Body() body: PatchPraiseBodyDto,
  ): Promise<PraiseDto> {
    const praiseId = parseIdString(params.praiseId, 'praiseId');
    await this.praiseService.update({
      actorUserId: principal.userId,
      praiseId,
      title: body.title,
      scheduledAt: body.scheduled_at === undefined ? undefined : new Date(body.scheduled_at),
    });
    return this.queryService.getPraise(principal.userId, praiseId);
  }

  /**
   * 주제·말씀 입력.
   *
   * **Guard를 걸지 않는다.** 인도자 **또는** 직책 레벨 90+가 쓸 수 있는데
   * `WorshipLeaderGuard`는 레벨을 보지 않아 목사님을 막아버린다.
   * 두 갈래 판정은 `PraiseService.setWord`가 한다.
   */
  @Patch('praises/:praiseId/word')
  @ApiOperation({ summary: '주제·말씀 입력 (인도자 또는 직책 레벨 90+)' })
  @ApiOkResponse({ type: PraiseDto })
  async setWord(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Body() body: SetPraiseWordBodyDto,
  ): Promise<PraiseDto> {
    const praiseId = parseIdString(params.praiseId, 'praiseId');
    await this.praiseService.setWord(
      {
        actorUserId: principal.userId,
        praiseId,
        theme: body.theme,
        scriptureReference: body.scripture_reference,
        sermonNote: body.sermon_note,
      },
      new Date(),
    );
    return this.queryService.getPraise(principal.userId, praiseId);
  }

  @Delete('praises/:praiseId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('praise', 'praiseId')
  @HttpCode(200)
  @ApiOperation({ summary: '예배 보관 (인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async archive(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.praiseService.archive(
      { actorUserId: principal.userId, praiseId: parseIdString(params.praiseId, 'praiseId') },
      new Date(),
    );
    return { deleted: true };
  }

  @Get('praises/:praiseId/comments')
  @ApiOperation({ summary: '팀원 의견·곡 추천 목록' })
  @ApiOkResponse({ type: PraiseCommentListResponseDto })
  listComments(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<PraiseCommentListResponseDto> {
    return this.queryService.listComments(
      principal.userId,
      parseIdString(params.praiseId, 'praiseId'),
    );
  }

  /** 작성은 팀 구성원이면 누구나. 인도자 전용이 아니라 Guard를 걸지 않는다. */
  @Post('praises/:praiseId/comments')
  @ApiOperation({ summary: '의견 작성 (팀 구성원)' })
  @ApiOkResponse({ type: PraiseCommentListResponseDto })
  async addComment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
    @Body() body: CreatePraiseCommentBodyDto,
  ): Promise<PraiseCommentListResponseDto> {
    const praiseId = parseIdString(params.praiseId, 'praiseId');
    await this.commentService.create({
      actorUserId: principal.userId,
      praiseId,
      content: body.content,
      songId:
        body.song_id === undefined || body.song_id === null
          ? null
          : parseIdString(body.song_id, 'song_id'),
      parentId:
        body.parent_id === undefined || body.parent_id === null
          ? null
          : parseIdString(body.parent_id, 'parent_id'),
    });
    return this.queryService.listComments(principal.userId, praiseId);
  }

  @Patch('praises/:praiseId/comments/:commentId')
  @ApiOperation({ summary: '의견 수정 (본인만)' })
  @ApiOkResponse({ type: PraiseCommentListResponseDto })
  async patchComment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseCommentIdParamDto,
    @Body() body: PatchPraiseCommentBodyDto,
  ): Promise<PraiseCommentListResponseDto> {
    await this.commentService.update({
      actorUserId: principal.userId,
      commentId: parseIdString(params.commentId, 'commentId'),
      content: body.content,
    });
    return this.queryService.listComments(
      principal.userId,
      parseIdString(params.praiseId, 'praiseId'),
    );
  }

  @Delete('praises/:praiseId/comments/:commentId')
  @HttpCode(200)
  @ApiOperation({ summary: '의견 삭제 (본인 또는 인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async removeComment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseCommentIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.commentService.remove(
      {
        actorUserId: principal.userId,
        commentId: parseIdString(params.commentId, 'commentId'),
      },
      new Date(),
    );
    return { deleted: true };
  }
  /**
   * 홈 할 일 카드.
   *
   * 팀 목록 → 팀별 예배 → 예배별 편성을 화면이 따로 부르면 팀·예배 수만큼 호출이 는다.
   * 여기서 한 번에 모으고 **경고에 필요한 것까지 함께 싣는다** — 빈 자리 수와 불가·애매인
   * 사람. 카드마다 다시 묻지 않게.
   *
   * Guard를 걸지 않는다. 내 것만 보는 라우트라 조직 ID가 경로에 없고, 볼 수 있는 팀은
   * 서비스가 `listTeams`와 같은 기준으로 판정한다.
   */
  @Get('me/assignments')
  @ApiOperation({ summary: '홈 할 일 — 다가오는 예배·내 자리·경고를 한 번에' })
  @ApiOkResponse({ type: MyAssignmentListResponseDto })
  listMyAssignments(
    @CurrentPrincipal() principal: AuthPrincipal,
  ): Promise<MyAssignmentListResponseDto> {
    return this.myAssignmentQueryService.listUpcoming({
      actorUserId: principal.userId,
      // 오늘 예배는 아직 할 일이다. 자정 기준으로 자른다.
      from: startOfSeoulDay(new Date()),
    }) as Promise<MyAssignmentListResponseDto>;
  }
}

/** 서울 기준 오늘 자정(UTC 순간). 오늘 낮 예배가 목록에서 빠지지 않게 한다. */
function startOfSeoulDay(now: Date): Date {
  const seoul = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return new Date(
    Date.UTC(seoul.getUTCFullYear(), seoul.getUTCMonth(), seoul.getUTCDate()) - 9 * 60 * 60 * 1000,
  );
}
