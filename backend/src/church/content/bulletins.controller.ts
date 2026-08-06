import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { BulletinQueryService } from './bulletin-query.service';
import { BulletinListResponseDto, ListBulletinsQueryDto } from './dto/bulletins.dto';

@ApiTags('church-bulletins')
@Controller('church/bulletins')
export class BulletinsController {
  constructor(private readonly bulletinQueryService: BulletinQueryService) {}

  @Get()
  @ApiOperation({ summary: '주보 목록 (공개)' })
  @ApiOkResponse({ type: BulletinListResponseDto })
  list(@Query() query: ListBulletinsQueryDto): Promise<BulletinListResponseDto> {
    return this.bulletinQueryService.listBulletins({
      cursor: query.cursor,
      limit: query.limit,
    });
  }
}
