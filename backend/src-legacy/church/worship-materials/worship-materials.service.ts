import { HttpStatus, Injectable } from '@nestjs/common';
import { WorshipMaterialSourceType } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateWorshipMaterialDto,
  UpdateWorshipMaterialDto,
} from './worship-materials.dto';

@Injectable()
export class WorshipMaterialsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.worshipMaterial.findMany({
      where: { is_active: true },
      orderBy: { service_date: 'desc' },
      include: { file: true },
    });
  }

  findOne(id: string) {
    return this.prisma.worshipMaterial.findFirst({
      where: { id, is_active: true },
      include: { file: true },
    });
  }

  async create(userId: string, dto: CreateWorshipMaterialDto) {
    this.assertSource(dto);
    return this.prisma.worshipMaterial.create({
      data: {
        title: dto.title,
        service_category: dto.service_category,
        service_date: new Date(dto.service_date),
        preacher_name: dto.preacher_name ?? null,
        series_name: dto.series_name ?? null,
        source_type: dto.source_type,
        youtube_url: dto.youtube_url ?? null,
        file_id: dto.file_id ?? null,
        created_by_id: userId,
      },
    });
  }

  async update(id: string, dto: UpdateWorshipMaterialDto) {
    await this.mustExist(id);
    if (dto.source_type) this.assertSource(dto as CreateWorshipMaterialDto);
    return this.prisma.worshipMaterial.update({
      where: { id },
      data: {
        ...dto,
        service_date: dto.service_date ? new Date(dto.service_date) : undefined,
      },
    });
  }

  async deactivate(id: string) {
    await this.mustExist(id);
    return this.prisma.worshipMaterial.update({ where: { id }, data: { is_active: false } });
  }

  /** source_type에 맞는 필드가 정확히 채워졌는지 (정책 §3.2). */
  private assertSource(dto: { source_type: WorshipMaterialSourceType; youtube_url?: string; file_id?: string }) {
    if (dto.source_type === WorshipMaterialSourceType.YOUTUBE_LINK) {
      if (!dto.youtube_url || dto.file_id) {
        throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, 'YOUTUBE_LINK는 youtube_url만');
      }
    } else {
      if (!dto.file_id || dto.youtube_url) {
        throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, 'FILE는 file_id만');
      }
    }
  }

  private async mustExist(id: string) {
    const m = await this.prisma.worshipMaterial.findUnique({ where: { id } });
    if (!m) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return m;
  }
}
