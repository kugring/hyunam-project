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

import { CommunityPostQueryService } from './community-post-query.service';
import {
  type CommunityPostRecord,
  CommunityPostService,
} from './community-post.service';
import {
  CommunityPostDto,
  CommunityPostIdParamDto,
  CommunityPostListResponseDto,
  CreateCommunityPostBodyDto,
  DeleteCommunityPostResponseDto,
  ListCommunityQueryDto,
  PatchCommunityPostBodyDto,
} from './dto/community.dto';

@ApiTags('church-community')
@Controller('church/community')
export class CommunityController {
  constructor(
    private readonly communityPostQueryService: CommunityPostQueryService,
    private readonly communityPostService: CommunityPostService,
  ) {}

  @Get()
  @ApiOperation({ summary: '자유게시판 목록 (공개)' })
  @ApiOkResponse({ type: CommunityPostListResponseDto })
  list(@Query() query: ListCommunityQueryDto): Promise<CommunityPostListResponseDto> {
    return this.communityPostQueryService.listPosts({
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: '자유게시판 글 상세 (공개)' })
  @ApiOkResponse({ type: CommunityPostDto })
  getOne(@Param() params: CommunityPostIdParamDto): Promise<CommunityPostDto> {
    return this.communityPostQueryService.getPost(parseIdString(params.id, 'id'));
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '자유게시판 글 작성' })
  @ApiOkResponse({ type: CommunityPostDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateCommunityPostBodyDto,
  ): Promise<CommunityPostDto> {
    const created = await this.communityPostService.create({
      actorUserId: principal.userId,
      title: body.title,
      content: body.content,
    });
    return toCommunityDto(created);
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '자유게시판 글 수정' })
  @ApiOkResponse({ type: CommunityPostDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CommunityPostIdParamDto,
    @Body() body: PatchCommunityPostBodyDto,
  ): Promise<CommunityPostDto> {
    const updated = await this.communityPostService.update({
      actorUserId: principal.userId,
      postId: parseIdString(params.id, 'id'),
      title: body.title,
      content: body.content,
    });
    return toCommunityDto(updated);
  }

  @Delete(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '자유게시판 글 보관' })
  @ApiOkResponse({ type: DeleteCommunityPostResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: CommunityPostIdParamDto,
  ): Promise<DeleteCommunityPostResponseDto> {
    await this.communityPostService.archive({
      actorUserId: principal.userId,
      postId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }
}

function toCommunityDto(record: CommunityPostRecord): CommunityPostDto {
  return {
    id: record.id.toString(),
    title: record.title,
    content: record.content,
    author_user_id: record.authorUserId.toString(),
    created_at: record.createdAt.toISOString(),
    author_name: record.authorName,
  };
}
