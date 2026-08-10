import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AnyTeamLeaderGuard } from '../../auth/guards/any-team-leader.guard';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { SongsService, UpsertSongDto } from './songs.service';

/**
 * 곡 라이브러리 — 로그인 + 아무 팀 소속이면 열람(정책 §교회 4.3).
 * 열람 가드는 로그인까지만(아무 팀 소속 판별은 추후 강화). 관리는 아무 팀의 팀장.
 */
@Controller('church/songs')
export class SongsController {
  constructor(private readonly songs: SongsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@Query('keyword') keyword?: string) {
    return this.songs.list(keyword);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.songs.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, AnyTeamLeaderGuard)
  create(@Body() dto: UpsertSongDto) {
    return this.songs.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, AnyTeamLeaderGuard)
  update(@Param('id') id: string, @Body() dto: UpsertSongDto) {
    return this.songs.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, AnyTeamLeaderGuard)
  remove(@Param('id') id: string) {
    return this.songs.deactivate(id);
  }
}
