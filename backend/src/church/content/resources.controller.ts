import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ListResourcesQueryDto, ResourceFileListResponseDto } from './dto/resources.dto';
import { ResourceFileQueryService } from './resource-file-query.service';

@ApiTags('church-resources')
@Controller('church/resources')
export class ResourcesController {
  constructor(private readonly resourceFileQueryService: ResourceFileQueryService) {}

  @Get()
  @ApiOperation({ summary: '자료실 목록 (공개 메타데이터)' })
  @ApiOkResponse({ type: ResourceFileListResponseDto })
  list(@Query() query: ListResourcesQueryDto): Promise<ResourceFileListResponseDto> {
    return this.resourceFileQueryService.listResources({
      category: query.category,
      cursor: query.cursor,
      limit: query.limit,
    });
  }
}
