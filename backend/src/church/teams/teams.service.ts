import { HttpStatus, Injectable } from '@nestjs/common';
import { TeamMemberPart } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';

export interface CreateTeamDto {
  name: string;
  description?: string;
  leader_user_id: string;
}
export interface UpdateTeamDto {
  name?: string;
  description?: string;
  is_active?: boolean;
}
export interface AddMemberDto {
  user_id: string;
  part?: TeamMemberPart;
}
export interface UpdateMemberDto {
  part?: TeamMemberPart;
  is_leader?: boolean;
}

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  myTeams(userId: string) {
    return this.prisma.team.findMany({
      where: { is_active: true, members: { some: { user_id: userId, is_active: true } } },
    });
  }

  findOne(teamId: string) {
    return this.prisma.team.findUnique({
      where: { id: teamId },
      include: {
        members: {
          where: { is_active: true },
          include: { user: { select: { id: true, name: true } } },
        },
      },
    });
  }

  /** 팀 생성 + 최초 팀장 (is_media_staff — 부트스트랩). */
  async create(dto: CreateTeamDto) {
    return this.prisma.team.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        members: {
          create: { user_id: dto.leader_user_id, is_leader: true },
        },
      },
      include: { members: true },
    });
  }

  async update(teamId: string, dto: UpdateTeamDto) {
    await this.mustTeam(teamId);
    return this.prisma.team.update({ where: { id: teamId }, data: dto });
  }

  /** 팀원 추가 — 재합류면 기존 행 is_active=true 복원(정책 §4.2). */
  async addMember(teamId: string, dto: AddMemberDto) {
    await this.mustTeam(teamId);
    return this.prisma.teamMember.upsert({
      where: { team_id_user_id: { team_id: teamId, user_id: dto.user_id } },
      update: { is_active: true, part: dto.part ?? undefined },
      create: { team_id: teamId, user_id: dto.user_id, part: dto.part ?? TeamMemberPart.OTHER },
    });
  }

  async updateMember(teamId: string, userId: string, dto: UpdateMemberDto) {
    const member = await this.mustMember(teamId, userId);
    // 마지막 팀장 해제 방지 (정책 §4.2)
    if (member.is_leader && dto.is_leader === false) {
      await this.assertNotLastLeader(teamId);
    }
    return this.prisma.teamMember.update({
      where: { team_id_user_id: { team_id: teamId, user_id: userId } },
      data: { part: dto.part, is_leader: dto.is_leader },
    });
  }

  async removeMember(teamId: string, userId: string) {
    const member = await this.mustMember(teamId, userId);
    if (member.is_leader) await this.assertNotLastLeader(teamId);
    return this.prisma.teamMember.update({
      where: { team_id_user_id: { team_id: teamId, user_id: userId } },
      data: { is_active: false },
    });
  }

  private async assertNotLastLeader(teamId: string) {
    const leaders = await this.prisma.teamMember.count({
      where: { team_id: teamId, is_leader: true, is_active: true },
    });
    if (leaders <= 1) {
      throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, '마지막 팀장은 해제 불가');
    }
  }

  private async mustTeam(teamId: string) {
    const t = await this.prisma.team.findUnique({ where: { id: teamId } });
    if (!t) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '팀 없음');
    return t;
  }

  private async mustMember(teamId: string, userId: string) {
    const m = await this.prisma.teamMember.findUnique({
      where: { team_id_user_id: { team_id: teamId, user_id: userId } },
    });
    if (!m || !m.is_active) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '팀원 없음');
    return m;
  }
}
