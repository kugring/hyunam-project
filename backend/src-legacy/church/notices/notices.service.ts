import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';

export interface UpsertNoticeDto {
  title?: string;
  content?: string;
  is_pinned?: boolean;
}

@Injectable()
export class NoticesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.notice.findMany({
      where: { is_active: true },
      orderBy: [{ is_pinned: 'desc' }, { created_at: 'desc' }],
    });
  }

  findOne(id: string) {
    return this.prisma.notice.findFirst({ where: { id, is_active: true } });
  }

  create(userId: string, dto: UpsertNoticeDto) {
    if (!dto.title || !dto.content) {
      throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, 'title·content 필수');
    }
    return this.prisma.notice.create({
      data: {
        title: dto.title,
        content: dto.content,
        is_pinned: dto.is_pinned ?? false,
        created_by_id: userId,
      },
    });
  }

  async update(id: string, dto: UpsertNoticeDto) {
    await this.mustExist(id);
    return this.prisma.notice.update({ where: { id }, data: dto });
  }

  async deactivate(id: string) {
    await this.mustExist(id);
    return this.prisma.notice.update({ where: { id }, data: { is_active: false } });
  }

  private async mustExist(id: string) {
    const n = await this.prisma.notice.findUnique({ where: { id } });
    if (!n) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return n;
  }
}
