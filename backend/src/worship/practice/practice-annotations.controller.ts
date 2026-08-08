import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import { PracticeRoomGuard, RequirePracticeRoomAccess } from '../access';
import { DeleteWorshipResponseDto } from '../teams';
import {
  PracticeAnnotationIdParamDto,
  PracticeAnnotationListResponseDto,
  PracticeAnnotationNoteDto,
  PracticeItemVersionIdParamDto,
  PracticeRenderListResponseDto,
  RequestRenderResponseDto,
  UpdateAnnotationNoteBodyDto,
} from './dto/practice.dto';
import { PracticeAnnotationService } from './practice-annotation.service';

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
  constructor(private readonly annotationService: PracticeAnnotationService) {}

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
}
