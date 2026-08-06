import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { parseIdString } from '@/common/http';

import {
  GalleryDetailDto,
  GalleryIdParamDto,
  GalleryListResponseDto,
  ListGalleriesQueryDto,
} from './dto/galleries.dto';
import { GalleryQueryService } from './gallery-query.service';

@ApiTags('church-galleries')
@Controller('church/galleries')
export class GalleriesController {
  constructor(private readonly galleryQueryService: GalleryQueryService) {}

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
}
