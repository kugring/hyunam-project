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
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MediaStaffOrLeaderGuard } from '../../auth/guards/media-staff-or-leader.guard';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { FilesService, WORSHIP_MIME } from '../../files/files.service';

/**
 * 교회 파일 — 예배자료·코드악보 업로드. 업로드/삭제는 is_media_staff 또는 아무 팀의 팀장(§4.6).
 * MIME은 예배자료 포괄(WORSHIP_MIME) 허용 — 코드악보의 PDF·이미지도 이 안에 포함.
 * FileObject 모델은 카페와 공유하되 라우트·권한은 분리.
 */
@Controller('church/files')
export class ChurchFilesController {
  constructor(private readonly files: FilesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, MediaStaffOrLeaderGuard)
  @UseInterceptors(FileInterceptor('file'))
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.files.store(file, WORSHIP_MIME);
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
  @UseGuards(JwtAuthGuard, MediaStaffOrLeaderGuard)
  remove(@Param('name') name: string) {
    return this.files.remove(name);
  }
}
