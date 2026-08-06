import {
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
  AcceptRenderResponseDto,
  PracticeAnnotationListResponseDto,
  PracticeItemVersionIdParamDto,
  PracticeRenderListResponseDto,
} from './dto/practice.dto';
import { PracticeQueryService } from './practice-query.service';
import { PracticeRenderService } from './practice-render.service';

@ApiTags('worship-practice-item-versions')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/practice-item-versions')
export class PracticeItemVersionsController {
  constructor(
    private readonly practiceQueryService: PracticeQueryService,
    private readonly practiceRenderService: PracticeRenderService,
  ) {}

  @Get(':id/annotations')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('itemVersion', 'id')
  @ApiOperation({ summary: '선택 곡 버전의 주석 초기 로드' })
  @ApiOkResponse({ type: PracticeAnnotationListResponseDto })
  async listAnnotations(
    @Param() params: PracticeItemVersionIdParamDto,
  ): Promise<PracticeAnnotationListResponseDto> {
    return {
      items: await this.practiceQueryService.listAnnotations(
        parseIdString(params.id, 'id'),
      ),
    };
  }

  @Post(':id/renders')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('itemVersion', 'id')
  @HttpCode(200)
  @ApiOperation({ summary: '선택 곡 INTERMEDIATE 합성 요청' })
  @ApiOkResponse({ type: AcceptRenderResponseDto })
  async requestRender(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeItemVersionIdParamDto,
  ): Promise<AcceptRenderResponseDto> {
    await this.practiceRenderService.requestIntermediate({
      actorUserId: principal.userId,
      practiceItemVersionId: parseIdString(params.id, 'id'),
    });
    return { accepted: true };
  }

  @Get(':id/renders')
  @UseGuards(PracticeRoomGuard)
  @RequirePracticeRoomAccess('itemVersion', 'id')
  @ApiOperation({ summary: '곡 버전의 중간·최종 합성 목록' })
  @ApiOkResponse({ type: PracticeRenderListResponseDto })
  async listRenders(
    @Param() params: PracticeItemVersionIdParamDto,
  ): Promise<PracticeRenderListResponseDto> {
    return {
      items: await this.practiceQueryService.listRenders(parseIdString(params.id, 'id')),
    };
  }
}
