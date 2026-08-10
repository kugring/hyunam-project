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
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import { formatDateOnly } from '../content/bulletin-query.service';

import {
  CreateGalleryBodyDto,
  DeleteGalleryResponseDto,
  GalleryDetailDto,
  GalleryIdParamDto,
  GalleryListResponseDto,
  GallerySummaryDto,
  ListGalleriesQueryDto,
  PatchGalleryBodyDto,
} from './dto/galleries.dto';
import { GalleryQueryService } from './gallery-query.service';
import { GalleryService, type GalleryRecord } from './gallery.service';

@ApiTags('church-galleries')
@Controller('church/galleries')
export class GalleriesController {
  constructor(
    private readonly galleryQueryService: GalleryQueryService,
    private readonly galleryService: GalleryService,
  ) {}

  @Get()
  @ApiOperation({ summary: '갤러리 목록 (공개)' })
  @ApiOkResponse({ type: GalleryListResponseDto })
  list(@Query() query: ListGalleriesQueryDto): Promise<GalleryListResponseDto> {
    return this.galleryQueryService.listGalleries({
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: '갤러리 상세·사진 (공개)' })
  @ApiOkResponse({ type: GalleryDetailDto })
  getOne(@Param() params: GalleryIdParamDto): Promise<GalleryDetailDto> {
    return this.galleryQueryService.getGallery(parseIdString(params.id, 'id'));
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '앨범 등록' })
  @ApiOkResponse({ type: GallerySummaryDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateGalleryBodyDto,
  ): Promise<GallerySummaryDto> {
    const created = await this.galleryService.create({
      actorUserId: principal.userId,
      title: body.title,
      description: body.description,
      eventStartDate: toDate(body.event_start_date),
      eventEndDate: toDate(body.event_end_date),
    });
    return toGalleryDto(created);
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '앨범 수정' })
  @ApiOkResponse({ type: GallerySummaryDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: GalleryIdParamDto,
    @Body() body: PatchGalleryBodyDto,
  ): Promise<GallerySummaryDto> {
    const updated = await this.galleryService.update({
      actorUserId: principal.userId,
      galleryId: parseIdString(params.id, 'id'),
      title: body.title,
      description: body.description,
      eventStartDate: toDate(body.event_start_date),
      eventEndDate: toDate(body.event_end_date),
    });
    return toGalleryDto(updated);
  }

  @Delete(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '앨범 보관' })
  @ApiOkResponse({ type: DeleteGalleryResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: GalleryIdParamDto,
  ): Promise<DeleteGalleryResponseDto> {
    await this.galleryService.archive({
      actorUserId: principal.userId,
      galleryId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: '앨범 복원 (레벨 100)' })
  @ApiOkResponse({ type: GallerySummaryDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: GalleryIdParamDto,
  ): Promise<GallerySummaryDto> {
    const restored = await this.galleryService.restore({
      actorUserId: principal.userId,
      galleryId: parseIdString(params.id, 'id'),
    });
    return toGalleryDto(restored);
  }
}

/**
 * `undefined`(안 보냄)와 `null`(비우기)을 구분해서 넘긴다.
 * 서비스가 그 차이로 "건드리지 않음"과 "지움"을 가른다.
 */
function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : new Date(value);
}

function toGalleryDto(record: GalleryRecord): GallerySummaryDto {
  return {
    id: record.id.toString(),
    title: record.title,
    description: record.description,
    event_start_date:
      record.eventStartDate === null ? null : formatDateOnly(record.eventStartDate),
    event_end_date: record.eventEndDate === null ? null : formatDateOnly(record.eventEndDate),
    photo_count: record.photoCount,
    cover_photo_id: record.coverPhotoId === null ? null : record.coverPhotoId.toString(),
    created_by_user_id: record.createdByUserId.toString(),
  };
}
