import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PracticeAnnotationType, type Prisma } from '@prisma/client';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import {
  DeletePracticeAnnotationResponseDto,
  PatchPracticeAnnotationBodyDto,
  PracticeAnnotationDto,
  PracticeAnnotationIdParamDto,
} from './dto/practice.dto';
import {
  PracticeAnnotationService,
  type PracticeAnnotationShape,
} from './practice-annotation.service';
import { PracticeQueryService } from './practice-query.service';

@ApiTags('worship-practice-annotations')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/practice-annotations')
export class PracticeAnnotationsController {
  constructor(
    private readonly practiceAnnotationService: PracticeAnnotationService,
    private readonly practiceQueryService: PracticeQueryService,
  ) {}

  @Patch(':id')
  @ApiOperation({ summary: '저장된 메모·주석 수정' })
  @ApiOkResponse({ type: PracticeAnnotationDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeAnnotationIdParamDto,
    @Body() body: PatchPracticeAnnotationBodyDto,
  ): Promise<PracticeAnnotationDto> {
    const annotationId = parseIdString(params.id, 'id');
    await this.practiceAnnotationService.update({
      actorUserId: principal.userId,
      annotationId,
      pageNumber: body.page_number,
      color: body.color,
      shape: toShape(body),
    });
    return this.practiceQueryService.getAnnotation(annotationId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '주석 삭제' })
  @ApiOkResponse({ type: DeletePracticeAnnotationResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PracticeAnnotationIdParamDto,
  ): Promise<DeletePracticeAnnotationResponseDto> {
    await this.practiceAnnotationService.remove({
      actorUserId: principal.userId,
      annotationId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }
}

function toShape(body: PatchPracticeAnnotationBodyDto): PracticeAnnotationShape | undefined {
  const hasShapeFields =
    body.annotation_type !== undefined ||
    body.path !== undefined ||
    body.x !== undefined ||
    body.y !== undefined ||
    body.text !== undefined;
  if (!hasShapeFields) return undefined;
  if (body.annotation_type === undefined) {
    throw new BadRequestException('shape 필드를 바꿀 때는 annotation_type이 필요합니다.');
  }
  if (body.annotation_type === PracticeAnnotationType.STROKE) {
    if (body.path === undefined) {
      throw new BadRequestException('STROKE 주석은 path가 필요합니다.');
    }
    return {
      annotationType: PracticeAnnotationType.STROKE,
      path: body.path as Prisma.InputJsonValue,
    };
  }
  if (body.x === undefined || body.y === undefined || body.text === undefined) {
    throw new BadRequestException('NOTE 주석은 x·y·text가 필요합니다.');
  }
  return {
    annotationType: PracticeAnnotationType.NOTE,
    x: body.x,
    y: body.y,
    text: body.text,
  };
}
