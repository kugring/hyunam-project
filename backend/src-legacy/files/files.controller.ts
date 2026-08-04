import {
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { existsSync } from 'fs';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { FilesService, IMAGE_MIME } from './files.service';

/** 카페 파일 — 메뉴 이미지 등. 업로드/삭제 CAFE_KEEPER. */
@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  @UseInterceptors(FileInterceptor('file'))
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.files.store(file, IMAGE_MIME);
  }

  @Get(':name')
  async get(@Param('name') name: string, @Res() res: Response) {
    const obj = await this.files.findByStoredName(name);
    const path = this.files.absolutePath(name);
    if (!obj || !existsSync(path)) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '파일 없음');
    }
    if (obj.mime_type) res.type(obj.mime_type);
    res.sendFile(path, { root: '.' });
  }

  @Delete(':name')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  remove(@Param('name') name: string) {
    return this.files.remove(name);
  }
}
