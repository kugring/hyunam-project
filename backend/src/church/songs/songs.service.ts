import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';

export interface UpsertSongDto {
  title?: string;
  original_key?: string;
  artist?: string;
  bpm?: number;
  reference_youtube_url?: string;
}

@Injectable()
export class SongsService {
  constructor(private readonly prisma: PrismaService) {}

  list(keyword?: string) {
    return this.prisma.song.findMany({
      where: {
        is_active: true,
        ...(keyword
          ? { OR: [{ title: { contains: keyword } }, { artist: { contains: keyword } }] }
          : {}),
      },
      orderBy: { title: 'asc' },
    });
  }

  async findOne(id: string) {
    const song = await this.prisma.song.findUnique({ where: { id } });
    if (!song) return null;
    const lastUsed = await this.prisma.praiseSetlistSong.findFirst({
      where: { song_id: id },
      orderBy: { setlist: { service_date: 'desc' } },
      select: { setlist: { select: { service_date: true } } },
    });
    return { ...song, last_used_at: lastUsed?.setlist.service_date ?? null };
  }

  create(dto: UpsertSongDto) {
    if (!dto.title) throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, 'title 필수');
    return this.prisma.song.create({
      data: {
        title: dto.title,
        original_key: dto.original_key ?? null,
        artist: dto.artist ?? null,
        bpm: dto.bpm ?? null,
        reference_youtube_url: dto.reference_youtube_url ?? null,
      },
    });
  }

  async update(id: string, dto: UpsertSongDto) {
    await this.mustExist(id);
    return this.prisma.song.update({ where: { id }, data: dto });
  }

  async deactivate(id: string) {
    await this.mustExist(id);
    return this.prisma.song.update({ where: { id }, data: { is_active: false } });
  }

  private async mustExist(id: string) {
    const s = await this.prisma.song.findUnique({ where: { id } });
    if (!s) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return s;
  }
}
