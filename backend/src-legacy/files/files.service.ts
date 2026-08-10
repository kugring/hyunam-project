import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import { unlink, writeFile } from 'fs/promises';
import { extname, join } from 'path';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { PrismaService } from '../prisma/prisma.service';

/** 업로드 대상별 MIME 화이트리스트. */
export const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const WORSHIP_MIME = [
  ...IMAGE_MIME,
  'application/pdf',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'video/mp4',
  'video/webm',
];
export const CHORD_MIME = [...IMAGE_MIME, 'application/pdf'];

@Injectable()
export class FilesService {
  private readonly dir: string;
  private readonly maxBytes: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.dir = config.get<string>('FILE_UPLOAD_DIR', './uploads');
    this.maxBytes = config.get<number>('FILE_MAX_SIZE_MB', 20) * 1024 * 1024;
    if (!existsSync(this.dir)) mkdirSync(this.dir, { recursive: true });
  }

  findByStoredName(storedName: string) {
    return this.prisma.fileObject.findUnique({ where: { stored_name: storedName } });
  }

  absolutePath(storedName: string): string {
    return join(this.dir, storedName);
  }

  /**
   * 업로드 저장 + FileObject 생성. MIME·크기 앱 레벨 검증(정책 §7, §교회 4.5).
   */
  async store(
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    allowedMime: string[],
  ) {
    if (!file) throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '파일 없음');
    if (!allowedMime.includes(file.mimetype)) {
      throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '허용되지 않은 형식');
    }
    if (file.size > this.maxBytes) {
      throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '파일 크기 초과');
    }
    const storedName = `${randomUUID()}${extname(file.originalname)}`;
    await writeFile(this.absolutePath(storedName), file.buffer);
    return this.prisma.fileObject.create({
      data: {
        stored_name: storedName,
        original_name: file.originalname,
        mime_type: file.mimetype,
        size: file.size,
      },
    });
  }

  async remove(storedName: string) {
    const obj = await this.findByStoredName(storedName);
    if (!obj) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    await unlink(this.absolutePath(storedName)).catch(() => undefined);
    await this.prisma.fileObject.delete({ where: { id: obj.id } });
    return { ok: true };
  }
}
