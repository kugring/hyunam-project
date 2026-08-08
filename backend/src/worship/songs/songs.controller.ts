import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import { DeleteWorshipResponseDto } from '../teams';
import {
  AddRenditionScoreBodyDto,
  AddSongAliasBodyDto,
  CreateRenditionBodyDto,
  CreateSongBodyDto,
  ListSongsQueryDto,
  ListTagsQueryDto,
  PatchSongBodyDto,
  RenditionIdParamDto,
  ReplacePartsBodyDto,
  ReplaceSongTagsBodyDto,
  SongAliasIdParamDto,
  SongIdParamDto,
  SongUsageListResponseDto,
  TagListResponseDto,
} from './dto/songs.dto';
import { RenditionService } from './rendition.service';
import { SongQueryService } from './song-query.service';
import { SongService } from './song.service';

/**
 * 곡 카탈로그. 특정 조직 소유가 아니라 쓰기는 `ORG_MANAGE` grant 하나면 되고
 * scope를 보지 않는다. 그래서 워십 Guard를 붙이지 않고 서비스가 판정한다.
 */
@ApiTags('worship-songs')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship')
export class SongsController {
  constructor(
    private readonly queryService: SongQueryService,
    private readonly songService: SongService,
    private readonly renditionService: RenditionService,
  ) {}

  @Get('songs')
  @ApiOperation({ summary: '곡 검색. 별칭도 함께 매칭하고 어떤 별칭에 걸렸는지 알린다' })
  list(@Query() query: ListSongsQueryDto): Promise<unknown> {
    return this.queryService.list({
      q: query.q,
      status: query.status,
      tags: query.tag,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get('songs/tags')
  @ApiOperation({ summary: '태그 사전 (GENRE·MOOD·USE)' })
  @ApiOkResponse({ type: TagListResponseDto })
  listTags(@Query() query: ListTagsQueryDto): Promise<TagListResponseDto> {
    return this.queryService.listTags(query.kind) as Promise<TagListResponseDto>;
  }

  @Post('songs')
  @ApiOperation({ summary: '곡 등록 (ORG_MANAGE)' })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateSongBodyDto,
  ): Promise<unknown> {
    const created = await this.songService.create({
      actorUserId: principal.userId,
      primaryTitle: body.primary_title,
      note: body.note,
      aliases: body.aliases,
    });
    return this.queryService.getSong(created.songId);
  }

  @Get('songs/:songId')
  @ApiOperation({ summary: '곡 상세 — 출처본·악보 키·곡 구조' })
  getOne(@Param() params: SongIdParamDto): Promise<unknown> {
    return this.queryService.getSong(parseIdString(params.songId, 'songId'));
  }

  @Get('songs/:songId/usages')
  @ApiOperation({ summary: '이 곡을 부른 예배 이력 (언제·무슨 말씀에·무슨 키로)' })
  @ApiOkResponse({ type: SongUsageListResponseDto })
  listUsages(@Param() params: SongIdParamDto): Promise<SongUsageListResponseDto> {
    return this.queryService.listUsages(
      parseIdString(params.songId, 'songId'),
    ) as Promise<SongUsageListResponseDto>;
  }

  @Patch('songs/:songId')
  @ApiOperation({ summary: '곡 수정 (ORG_MANAGE)' })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
    @Body() body: PatchSongBodyDto,
  ): Promise<unknown> {
    const songId = parseIdString(params.songId, 'songId');
    await this.songService.update({
      actorUserId: principal.userId,
      songId,
      primaryTitle: body.primary_title,
      note: body.note,
    });
    return this.queryService.getSong(songId);
  }

  @Delete('songs/:songId')
  @HttpCode(200)
  @ApiOperation({ summary: '곡 보관 (ORG_MANAGE). 참조 중인 콘티는 건드리지 않는다' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async archive(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.songService.archive(
      { actorUserId: principal.userId, songId: parseIdString(params.songId, 'songId') },
      new Date(),
    );
    return { deleted: true };
  }

  @Post('songs/:songId/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '곡 복원 (ORG_MANAGE)' })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
  ): Promise<unknown> {
    const songId = parseIdString(params.songId, 'songId');
    await this.songService.restore({ actorUserId: principal.userId, songId });
    return this.queryService.getSong(songId);
  }

  @Post('songs/:songId/aliases')
  @ApiOperation({ summary: '별칭 추가 (ORG_MANAGE)' })
  async addAlias(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
    @Body() body: AddSongAliasBodyDto,
  ): Promise<unknown> {
    const songId = parseIdString(params.songId, 'songId');
    await this.songService.addAlias({
      actorUserId: principal.userId,
      songId,
      title: body.title,
    });
    return this.queryService.getSong(songId);
  }

  @Delete('songs/:songId/aliases/:aliasId')
  @HttpCode(200)
  @ApiOperation({ summary: '별칭 제외 (ORG_MANAGE)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async removeAlias(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongAliasIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.songService.removeAlias(
      {
        actorUserId: principal.userId,
        songId: parseIdString(params.songId, 'songId'),
        aliasId: parseIdString(params.aliasId, 'aliasId'),
      },
      new Date(),
    );
    return { deleted: true };
  }

  @Put('songs/:songId/tags')
  @HttpCode(200)
  @ApiOperation({ summary: '태그 통째 교체 (ORG_MANAGE)' })
  async replaceTags(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
    @Body() body: ReplaceSongTagsBodyDto,
  ): Promise<unknown> {
    const songId = parseIdString(params.songId, 'songId');
    await this.songService.replaceTags(
      { actorUserId: principal.userId, songId, tags: body.tags },
      new Date(),
    );
    return this.queryService.getSong(songId);
  }

  @Post('songs/:songId/renditions')
  @ApiOperation({ summary: '출처본 추가 (ORG_MANAGE). 아티스트·원키·유튜브가 여기 붙는다' })
  async addRendition(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: SongIdParamDto,
    @Body() body: CreateRenditionBodyDto,
  ): Promise<unknown> {
    const songId = parseIdString(params.songId, 'songId');
    await this.renditionService.create({
      actorUserId: principal.userId,
      songId,
      artist: body.artist,
      originalKey: body.original_key,
      durationSeconds: body.duration_seconds,
      youtubeUrl: body.youtube_url,
      sourceNote: body.source_note,
      isPrimary: body.is_primary,
    });
    return this.queryService.getSong(songId);
  }

  @Post('renditions/:renditionId/primary')
  @HttpCode(200)
  @ApiOperation({ summary: '대표 출처본 지정 (ORG_MANAGE). 기존 대표는 내려간다' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async setPrimary(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: RenditionIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.renditionService.setPrimary({
      actorUserId: principal.userId,
      renditionId: parseIdString(params.renditionId, 'renditionId'),
    });
    return { deleted: false };
  }

  @Post('renditions/:renditionId/scores')
  @HttpCode(200)
  @ApiOperation({ summary: '악보 추가 (ORG_MANAGE). 악보마다 자기 코드 키를 가진다' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async addScore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: RenditionIdParamDto,
    @Body() body: AddRenditionScoreBodyDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.renditionService.addScore({
      actorUserId: principal.userId,
      renditionId: parseIdString(params.renditionId, 'renditionId'),
      fileId: parseIdString(body.file_id, 'file_id'),
      key: body.key,
      pageCount: body.page_count,
    });
    return { deleted: false };
  }

  @Put('renditions/:renditionId/parts')
  @HttpCode(200)
  @ApiOperation({
    summary: '곡 구조 통째 저장 (ORG_MANAGE). 진행표가 쓰는 구조는 바꿀 수 없다',
  })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async replaceParts(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: RenditionIdParamDto,
    @Body() body: ReplacePartsBodyDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.renditionService.replaceParts(
      {
        actorUserId: principal.userId,
        renditionId: parseIdString(params.renditionId, 'renditionId'),
        parts: body.parts,
      },
      new Date(),
    );
    return { deleted: false };
  }

  @Delete('renditions/:renditionId')
  @HttpCode(200)
  @ApiOperation({ summary: '출처본 보관 (ORG_MANAGE)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async archiveRendition(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: RenditionIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.renditionService.archive(
      {
        actorUserId: principal.userId,
        renditionId: parseIdString(params.renditionId, 'renditionId'),
      },
      new Date(),
    );
    return { deleted: true };
  }
}
