import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthUser } from '../../auth/auth.types';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { TeamLeaderGuard } from '../../auth/guards/team-leader.guard';
import { TeamMemberGuard } from '../../auth/guards/team-member.guard';
import {
  AddSongDto,
  CreateSetlistDto,
  PraiseSetlistsService,
  UpdateSetlistDto,
} from './praise-setlists.service';

@Controller('church')
export class PraiseSetlistsController {
  constructor(private readonly setlists: PraiseSetlistsService) {}

  // ── 열람: 해당 팀원 ───────────────────────────
  @Get('teams/:id/setlists')
  @UseGuards(JwtAuthGuard, TeamMemberGuard)
  listByTeam(@Param('id') teamId: string) {
    return this.setlists.listByTeam(teamId);
  }

  @Get('setlists/:id')
  @UseGuards(JwtAuthGuard, TeamMemberGuard)
  findOne(@Param('id') id: string) {
    return this.setlists.findOne(id);
  }

  // ── 관리: 해당 팀 팀장 ────────────────────────
  @Post('teams/:id/setlists')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  create(@Param('id') teamId: string, @CurrentUser() user: AuthUser, @Body() dto: CreateSetlistDto) {
    return this.setlists.create(teamId, user.id, dto);
  }

  @Patch('setlists/:id')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  update(@Param('id') id: string, @Body() dto: UpdateSetlistDto) {
    return this.setlists.update(id, dto);
  }

  @Delete('setlists/:id')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  remove(@Param('id') id: string) {
    return this.setlists.deactivate(id);
  }

  @Post('setlists/:id/songs')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  addSong(@Param('id') id: string, @Body() dto: AddSongDto) {
    return this.setlists.addSong(id, dto);
  }

  @Patch('setlists/:id/songs/:entryId')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  updateSong(@Param('id') id: string, @Param('entryId') entryId: string, @Body() dto: Partial<AddSongDto>) {
    return this.setlists.updateSong(id, entryId, dto);
  }

  @Delete('setlists/:id/songs/:entryId')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  removeSong(@Param('id') id: string, @Param('entryId') entryId: string) {
    return this.setlists.removeSong(id, entryId);
  }
}
