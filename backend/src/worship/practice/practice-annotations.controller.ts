import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import { PracticeRoomGuard, RequirePracticeRoomAccess } from '../access';
import { DeleteWorshipResponseDto } from '../teams';
import {
  CreateManualVersionBodyDto,
  CreateManualVersionResponseDto,
  CreatePracticeCommentBodyDto,
  PracticeAnnotationIdParamDto,
  PracticeAnnotationListResponseDto,
  PracticeAnnotationNoteDto,
  PracticeCommentDto,
  PracticeCommentIdParamDto,
  PracticeCommentListResponseDto,
  PracticeItemVersionIdParamDto,
  PracticeRenderListResponseDto,
  PracticeRoomItemIdParamDto,
  RequestRenderResponseDto,
  UpdateAnnotationNoteBodyDto,
} from './dto/practice.dto';
import { PracticeAnnotationService } from './practice-annotation.service';
import { PracticeCommentService } from './practice-comment.service';
import { PracticeVersionService } from './practice-version.service';

/**
 * 주석·합성.
 *
 * 곡 버전을 경로에 든 라우트는 `itemVersion` 참가 판정이고, 주석 하나를 경로에 든
 * 라우트는 팀을 알려면 주석→버전→방→콘티까지 네 단계를 타야 해서 Guard를 걸 수 없다.
 * 그쪽은 서비스가 작성자 본인 또는 인도자를 판정한다.
 */
@ApiTags('worship-practice')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship')
export class PracticeAnnotationsController {
  constructor(
    private readonly annotationService: PracticeAnnotationService,
    private readonly commentService: PracticeCommentService,
    private readonly versionService: PracticeVersionService,
  ) {}

  @Get('practice-item-versions/:id/annotations')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('itemVersion', 'id')
  @ApiOperation({ summary: '선택 곡 버전의 주석 초기 로드 (생성은 소켓이 맡는다)' })
  @ApiOkResponse({ type: PracticeAnnotationListResponseDto })
  listAnnotations(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeItemVersionIdParamDto,
  ): Promise<PracticeAnnotationListResponseDto> {
    return this.annotationService.listAnnotations(
      principal.userId,
      parseIdString(params.id, 'id'),
    ) as Promise<PracticeAnnotationListResponseDto>;
  }

  @Post('practice-item-versions/:id/renders')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('itemVersion', 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '중간 합성 요청. 접수만 하고 파일은 작업이 만든다' })
  @ApiOkResponse({ type: RequestRenderResponseDto })
  requestRender(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeItemVersionIdParamDto,
  ): Promise<RequestRenderResponseDto> {
    return this.annotationService.requestRender(
      {
        actorUserId: principal.userId,
        practiceItemVersionId: parseIdString(params.id, 'id'),
      },
      new Date(),
    );
  }

  @Get('practice-item-versions/:id/renders')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('itemVersion', 'id')
  @ApiOperation({ summary: '곡 버전의 중간·최종 합성 목록' })
  @ApiOkResponse({ type: PracticeRenderListResponseDto })
  listRenders(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeItemVersionIdParamDto,
  ): Promise<PracticeRenderListResponseDto> {
    return this.annotationService.listRenders(
      principal.userId,
      parseIdString(params.id, 'id'),
    ) as Promise<PracticeRenderListResponseDto>;
  }

  @Patch('practice-annotations/:id')
  @ApiOperation({ summary: '저장된 메모 수정 (작성자 또는 인도자)' })
  @ApiOkResponse({ type: PracticeAnnotationNoteDto })
  updateNote(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeAnnotationIdParamDto,
    @Body() body: UpdateAnnotationNoteBodyDto,
  ): Promise<PracticeAnnotationNoteDto> {
    return this.annotationService.updateNote(
      {
        actorUserId: principal.userId,
        annotationId: parseIdString(params.id, 'id'),
        text: body.text,
      },
      new Date(),
    );
  }

  @Delete('practice-annotations/:id')
  @HttpCode(200)
  @ApiOperation({ summary: '주석 삭제 (작성자 또는 인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeAnnotationIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.annotationService.remove(
      { actorUserId: principal.userId, annotationId: parseIdString(params.id, 'id') },
      new Date(),
    );
    return { deleted: true };
  }

  /**
   * 나눔 목록·작성.
   *
   * Guard를 걸지 않는다. 경로가 연습방 곡 ID라 팀을 알려면 곡→방→콘티를 타야 하고,
   * 서비스가 그 질의를 이미 한다. 통과 기준은 방 참가와 같다.
   */
  @Get('practice-room-items/:itemId/comments')
  @ApiOperation({ summary: '연습방 곡 나눔 목록' })
  @ApiOkResponse({ type: PracticeCommentListResponseDto })
  listComments(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomItemIdParamDto,
  ): Promise<PracticeCommentListResponseDto> {
    return this.commentService.list(
      principal.userId,
      parseIdString(params.itemId, 'itemId'),
    ) as Promise<PracticeCommentListResponseDto>;
  }

  @Post('practice-room-items/:itemId/comments')
  @ApiOperation({ summary: '연습방 곡 나눔 작성 (방에 들어올 수 있으면 쓸 수 있다)' })
  @ApiOkResponse({ type: PracticeCommentDto })
  createComment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomItemIdParamDto,
    @Body() body: CreatePracticeCommentBodyDto,
  ): Promise<PracticeCommentDto> {
    return this.commentService.create({
      actorUserId: principal.userId,
      practiceRoomItemId: parseIdString(params.itemId, 'itemId'),
      content: body.content,
    }) as Promise<PracticeCommentDto>;
  }

  @Delete('practice-comments/:id')
  @HttpCode(200)
  @ApiOperation({ summary: '나눔 삭제 (작성자 또는 인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async removeComment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeCommentIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.commentService.remove(
      { actorUserId: principal.userId, commentId: parseIdString(params.id, 'id') },
      new Date(),
    );
    return { deleted: true };
  }
  /**
   * 연습방 안에서 곡 정보·악보 바꾸기.
   *
   * Guard를 걸지 않는다(§10.2) — 경로에 조직 ID가 없고 인도자 판정은 서비스가 한다.
   * 참가 Guard를 얹으면 "들어올 수 있으면 고칠 수 있다"로 읽힌다.
   */
  @Post('practice-room-items/:itemId/versions')
  @ApiOperation({ summary: '곡 정보·악보 MANUAL_EDIT 버전 생성 (인도자). 어긋나면 409' })
  @ApiOkResponse({ type: CreateManualVersionResponseDto })
  async createManualVersion(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeRoomItemIdParamDto,
    @Body() body: CreateManualVersionBodyDto,
  ): Promise<CreateManualVersionResponseDto> {
    const created = await this.versionService.createManualEdit({
      actorUserId: principal.userId,
      practiceRoomItemId: parseIdString(params.itemId, 'itemId'),
      expectedCurrentVersionId: parseIdString(
        body.expected_current_version_id,
        'expected_current_version_id',
      ),
      performanceKey: body.performance_key,
      itemNote: body.item_note,
      sourceFileId:
        body.source_file_id === undefined || body.source_file_id === null
          ? undefined
          : parseIdString(body.source_file_id, 'source_file_id'),
    });
    return { practice_item_version_id: created.practiceItemVersionId.toString() };
  }
}
