import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Readable } from 'node:stream';

interface UploadedBinaryFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import {
  DeleteFileResponseDto,
  FileIdParamDto,
  FileObjectDto,
  UploadFileFieldsDto,
} from './dto/files.dto';
import { FileAccessGuard } from './file-access.guard';
import { RequireFileAccess } from './file-access.metadata';
import { FileObjectService } from './file-object.service';
import { FileStorageService } from './file-storage.service';

@ApiTags('files')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(
    private readonly fileObjectService: FileObjectService,
    private readonly fileStorageService: FileStorageService,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: '파일 업로드·FileObject 생성' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        access_scope: { type: 'string', enum: ['PUBLIC', 'POSITION_LEVEL', 'TEAM_MEMBER'] },
        minimum_authority_level: { type: 'integer', minimum: 1, maximum: 100 },
        checksum: { type: 'string', pattern: '^[0-9a-f]{64}$' },
      },
    },
  })
  @ApiOkResponse({ type: FileObjectDto })
  async upload(
    @CurrentPrincipal() principal: AuthPrincipal,
    @UploadedFile() file: UploadedBinaryFile | undefined,
    @Body() body: UploadFileFieldsDto,
  ): Promise<FileObjectDto> {
    if (file === undefined) {
      throw new BadRequestException({
        code: 'FILE_REQUIRED',
        message: 'multipart 필드 file이 필요합니다.',
        details: {},
      });
    }

    return this.fileObjectService.upload({
      actorUserId: principal.userId,
      body: Readable.from(file.buffer),
      originalName: file.originalname,
      mimeType: file.mimetype,
      declaredSizeBytes: file.size,
      expectedChecksumSha256: body.checksum,
      accessScope: body.access_scope,
      minimumAuthorityLevel: body.minimum_authority_level,
    });
  }

  @Get(':id/download')
  @UseGuards(FileAccessGuard)
  @RequireFileAccess('id')
  @ApiOperation({ summary: '파일 스트리밍 다운로드' })
  async download(
    @Param() params: FileIdParamDto,
    @Res() response: Response,
  ): Promise<void> {
    const blob = await this.fileObjectService.getActiveBlob(parseIdString(params.id, 'id'));
    const stream = await this.fileStorageService.openReadStream(blob.storageKey);
    response.setHeader('Content-Type', blob.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(blob.originalName)}`,
    );
    response.setHeader('Content-Length', blob.size.toString());
    stream.pipe(response);
  }

  @Get(':id')
  @UseGuards(FileAccessGuard)
  @RequireFileAccess('id')
  @ApiOperation({ summary: '파일 메타데이터' })
  @ApiOkResponse({ type: FileObjectDto })
  getOne(@Param() params: FileIdParamDto): Promise<FileObjectDto> {
    return this.fileObjectService.getMetadata(parseIdString(params.id, 'id'));
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '파일 soft-delete (업로더 또는 레벨 90+)' })
  @ApiOkResponse({ type: DeleteFileResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: FileIdParamDto,
  ): Promise<DeleteFileResponseDto> {
    await this.fileObjectService.softDelete(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: '파일 복원 (레벨 100)' })
  @ApiOkResponse({ type: FileObjectDto })
  restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: FileIdParamDto,
  ): Promise<FileObjectDto> {
    return this.fileObjectService.restore(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }
}
