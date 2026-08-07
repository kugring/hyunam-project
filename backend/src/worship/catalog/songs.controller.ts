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
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import {
  CreateSongBodyDto,
  DeleteSongResponseDto,
  ListSongsQueryDto,
  PatchSongBodyDto,
  SongDto,
  SongIdParamDto,
  SongListResponseDto,
} from './dto/songs.dto';
import { SongQueryService } from './song-query.service';
import { SongService } from './song.service';

@ApiTags('worship-songs')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/songs')
export class SongsController {
  constructor(
    private readonly songQueryService: SongQueryService,
    private readonly songService: SongService,
  ) {}

  @Get()
  @ApiOperation({ summary: '곡 목록·검색' })
  @ApiOkResponse({ type: SongListResponseDto })
  list(@Query() query: ListSongsQueryDto): Promise<SongListResponseDto> {
    return this.songQueryService.listSongs({
      q: query.q,
      status: query.status,
      tag: query.tag,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  /** `:id`보다 먼저 등록해 tags가 id로 해석되지 않게 한다. */
  @Get('tags')
  @ApiOperation({ summary: '활성 곡 태그 사전' })
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'string' } } })
  listTags(): Promise<string[]> {
    return this.songQueryService.listSongTags();
  }

  @Post()
  @ApiOperation({ summary: '곡 등록 (ORG_MANAGE 임의 scope)' })
  @ApiOkResponse({ type: SongDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateSongBodyDto,
  ): Promise<SongDto> {
    const created = await this.songService.create({
      actorUserId: principal.userId,
      title: body.title,
      artist: body.artist,
      defaultKey: body.default_key,
      tags: body.tags,
      note: body.note,
    });
    return this.songQueryService.getSong(created.id);
  }

  @Get(':id')
  @ApiOperation({ summary: '곡 상세' })
  @ApiOkResponse({ type: SongDto })
  getOne(@Param() params: SongIdParamDto): Promise<SongDto> {
    return this.songQueryService.getSong(parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @ApiOperation({ summary: '곡 수정' })
  @ApiOkResponse({ type: SongDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
    @Body() body: PatchSongBodyDto,
  ): Promise<SongDto> {
    const songId = parseIdString(params.id, 'id');
    await this.songService.update({
      actorUserId: principal.userId,
      songId,
      title: body.title,
      artist: body.artist,
      defaultKey: body.default_key,
      tags: body.tags,
      note: body.note,
    });
    return this.songQueryService.getSong(songId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '곡 보관' })
  @ApiOkResponse({ type: DeleteSongResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
  ): Promise<DeleteSongResponseDto> {
    await this.songService.archive({
      actorUserId: principal.userId,
      songId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '곡 복원' })
  @ApiOkResponse({ type: SongDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
  ): Promise<SongDto> {
    const songId = parseIdString(params.id, 'id');
    await this.songService.restore({
      actorUserId: principal.userId,
      songId,
    });
    return this.songQueryService.getSong(songId);
  }
}
