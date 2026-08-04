import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthUser } from '../../auth/auth.types';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MediaStaffGuard } from '../../auth/guards/media-staff.guard';
import { TeamLeaderGuard } from '../../auth/guards/team-leader.guard';
import { TeamMemberGuard } from '../../auth/guards/team-member.guard';
import {
  AddMemberDto,
  CreateTeamDto,
  TeamsService,
  UpdateMemberDto,
  UpdateTeamDto,
} from './teams.service';

@Controller('church/teams')
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  myTeams(@CurrentUser() user: AuthUser) {
    return this.teams.myTeams(user.id);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, TeamMemberGuard)
  findOne(@Param('id') id: string) {
    return this.teams.findOne(id);
  }

  // 생성·팀 수정: is_media_staff
  @Post()
  @UseGuards(JwtAuthGuard, MediaStaffGuard)
  create(@Body() dto: CreateTeamDto) {
    return this.teams.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, MediaStaffGuard)
  update(@Param('id') id: string, @Body() dto: UpdateTeamDto) {
    return this.teams.update(id, dto);
  }

  // 팀원 관리: 해당 팀 팀장
  @Post(':id/members')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  addMember(@Param('id') id: string, @Body() dto: AddMemberDto) {
    return this.teams.addMember(id, dto);
  }

  @Patch(':id/members/:userId')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  updateMember(@Param('id') id: string, @Param('userId') userId: string, @Body() dto: UpdateMemberDto) {
    return this.teams.updateMember(id, userId, dto);
  }

  @Delete(':id/members/:userId')
  @UseGuards(JwtAuthGuard, TeamLeaderGuard)
  removeMember(@Param('id') id: string, @Param('userId') userId: string) {
    return this.teams.removeMember(id, userId);
  }
}
