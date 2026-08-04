import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';

export interface CreateSetlistDto {
  title: string;
  service_date: string;
  scripture_reference?: string;
  theme?: string;
  leader_note?: string;
}
export interface UpdateSetlistDto {
  title?: string;
  service_date?: string;
  scripture_reference?: string;
  theme?: string;
  leader_note?: string;
  is_active?: boolean;
}
export interface AddSongDto {
  song_id: string;
  order: number;
  performance_key?: string;
  tempo_note?: string;
  repeat_note?: string;
  chord_chart_file_id?: string;
}

@Injectable()
export class PraiseSetlistsService {
  constructor(private readonly prisma: PrismaService) {}

  listByTeam(teamId: string) {
    return this.prisma.praiseSetlist.findMany({
      where: { team_id: teamId, is_active: true },
      orderBy: { service_date: 'desc' },
    });
  }

  findOne(id: string) {
    return this.prisma.praiseSetlist.findFirst({
      where: { id, is_active: true },
      include: {
        songs: { orderBy: { order: 'asc' }, include: { song: true, chord_chart_file: true } },
      },
    });
  }

  create(teamId: string, userId: string, dto: CreateSetlistDto) {
    return this.prisma.praiseSetlist.create({
      data: {
        team_id: teamId,
        title: dto.title,
        service_date: new Date(dto.service_date),
        scripture_reference: dto.scripture_reference ?? null,
        theme: dto.theme ?? null,
        leader_note: dto.leader_note ?? null,
        created_by_id: userId,
      },
    });
  }

  async update(id: string, dto: UpdateSetlistDto) {
    await this.mustSetlist(id);
    return this.prisma.praiseSetlist.update({
      where: { id },
      data: { ...dto, service_date: dto.service_date ? new Date(dto.service_date) : undefined },
    });
  }

  async deactivate(id: string) {
    await this.mustSetlist(id);
    return this.prisma.praiseSetlist.update({ where: { id }, data: { is_active: false } });
  }

  /** 콘티에 곡 추가 — order는 콘티 내 유니크(앱 레벨, 결정 23A). */
  async addSong(setlistId: string, dto: AddSongDto) {
    await this.mustSetlist(setlistId);
    const dup = await this.prisma.praiseSetlistSong.findFirst({
      where: { setlist_id: setlistId, order: dto.order },
    });
    if (dup) throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, '이미 사용 중인 순서');
    return this.prisma.praiseSetlistSong.create({
      data: {
        setlist_id: setlistId,
        song_id: dto.song_id,
        order: dto.order,
        performance_key: dto.performance_key ?? null,
        tempo_note: dto.tempo_note ?? null,
        repeat_note: dto.repeat_note ?? null,
        chord_chart_file_id: dto.chord_chart_file_id ?? null,
      },
    });
  }

  async updateSong(setlistId: string, entryId: string, dto: Partial<AddSongDto>) {
    const entry = await this.prisma.praiseSetlistSong.findUnique({ where: { id: entryId } });
    if (!entry || entry.setlist_id !== setlistId) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (dto.order !== undefined && dto.order !== entry.order) {
      const dup = await this.prisma.praiseSetlistSong.findFirst({
        where: { setlist_id: setlistId, order: dto.order },
      });
      if (dup) throw new AppException(ResponseCode.CONFLICT, HttpStatus.CONFLICT, '이미 사용 중인 순서');
    }
    return this.prisma.praiseSetlistSong.update({ where: { id: entryId }, data: dto });
  }

  async removeSong(setlistId: string, entryId: string) {
    const entry = await this.prisma.praiseSetlistSong.findUnique({ where: { id: entryId } });
    if (!entry || entry.setlist_id !== setlistId) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    await this.prisma.praiseSetlistSong.delete({ where: { id: entryId } });
    return { ok: true };
  }

  private async mustSetlist(id: string) {
    const s = await this.prisma.praiseSetlist.findUnique({ where: { id } });
    if (!s) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return s;
  }
}
