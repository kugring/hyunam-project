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
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import {
  CreateNoticeBodyDto,
  DeleteNoticeResponseDto,
  ListNoticesQueryDto,
  NoticeDto,
  NoticeIdParamDto,
  NoticeListResponseDto,
  PatchNoticeBodyDto,
} from './dto/notices.dto';
import { NoticeQueryService } from './notice-query.service';
import { NoticeService, type NoticeRecord } from './notice.service';

@ApiTags('church-notices')
@Controller('church/notices')
export class NoticesController {
  constructor(
    private readonly noticeQueryService: NoticeQueryService,
    private readonly noticeService: NoticeService,
  ) {}

  @Get()
  @ApiOperation({ summary: '공지 목록 (공개)' })
  @ApiOkResponse({ type: NoticeListResponseDto })
  list(@Query() query: ListNoticesQueryDto): Promise<NoticeListResponseDto> {
    return this.noticeQueryService.listNotices({
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: '공지 상세 (공개)' })
  @ApiOkResponse({ type: NoticeDto })
  getOne(@Param() params: NoticeIdParamDto): Promise<NoticeDto> {
    return this.noticeQueryService.getNotice(parseIdString(params.id, 'id'));
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '공지 생성' })
  @ApiOkResponse({ type: NoticeDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateNoticeBodyDto,
  ): Promise<NoticeDto> {
    const created = await this.noticeService.create({
      actorUserId: principal.userId,
      title: body.title,
      content: body.content,
      isPinned: body.is_pinned,
    });
    return toNoticeDto(created);
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '공지 수정' })
  @ApiOkResponse({ type: NoticeDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: NoticeIdParamDto,
    @Body() body: PatchNoticeBodyDto,
  ): Promise<NoticeDto> {
    const updated = await this.noticeService.update({
      actorUserId: principal.userId,
      noticeId: parseIdString(params.id, 'id'),
      title: body.title,
      content: body.content,
      isPinned: body.is_pinned,
    });
    return toNoticeDto(updated);
  }

  @Delete(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '공지 보관' })
  @ApiOkResponse({ type: DeleteNoticeResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: NoticeIdParamDto,
  ): Promise<DeleteNoticeResponseDto> {
    await this.noticeService.archive({
      actorUserId: principal.userId,
      noticeId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: '공지 복원 (레벨 100)' })
  @ApiOkResponse({ type: NoticeDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: NoticeIdParamDto,
  ): Promise<NoticeDto> {
    const restored = await this.noticeService.restore({
      actorUserId: principal.userId,
      noticeId: parseIdString(params.id, 'id'),
    });
    return toNoticeDto(restored);
  }
}

function toNoticeDto(record: NoticeRecord): NoticeDto {
  return {
    id: record.id.toString(),
    title: record.title,
    content: record.content,
    is_pinned: record.isPinned,
    created_by_user_id: record.createdByUserId.toString(),
    created_at: record.createdAt.toISOString(),
    author_name: record.authorName,
  };
}
