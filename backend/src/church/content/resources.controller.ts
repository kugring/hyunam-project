import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import {
  CreateResourceFileBodyDto,
  DeleteResourceFileResponseDto,
  ListResourcesQueryDto,
  PatchResourceFileBodyDto,
  ResourceFileDto,
  ResourceFileIdParamDto,
  ResourceFileListResponseDto,
} from './dto/resources.dto';
import { ResourceFileQueryService } from './resource-file-query.service';
import { ResourceFileService, type ResourceFileRecord } from './resource-file.service';

@ApiTags('church-resources')
@Controller('church/resources')
export class ResourcesController {
  constructor(
    private readonly resourceFileQueryService: ResourceFileQueryService,
    private readonly resourceFileService: ResourceFileService,
  ) {}

  @Get()
  @ApiOperation({ summary: '자료실 목록 (공개 메타데이터)' })
  @ApiOkResponse({ type: ResourceFileListResponseDto })
  list(@Query() query: ListResourcesQueryDto): Promise<ResourceFileListResponseDto> {
    return this.resourceFileQueryService.listResources({
      category: query.category,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '자료 등록' })
  @ApiOkResponse({ type: ResourceFileDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateResourceFileBodyDto,
  ): Promise<ResourceFileDto> {
    const created = await this.resourceFileService.create({
      actorUserId: principal.userId,
      title: body.title,
      fileId: parseIdString(body.file_id, 'file_id'),
      description: body.description,
      category: body.category,
    });
    return toResourceFileDto(created);
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '자료 수정' })
  @ApiOkResponse({ type: ResourceFileDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ResourceFileIdParamDto,
    @Body() body: PatchResourceFileBodyDto,
  ): Promise<ResourceFileDto> {
    const updated = await this.resourceFileService.update({
      actorUserId: principal.userId,
      resourceFileId: parseIdString(params.id, 'id'),
      title: body.title,
      fileId: body.file_id === undefined ? undefined : parseIdString(body.file_id, 'file_id'),
      description: body.description,
      category: body.category,
    });
    return toResourceFileDto(updated);
  }

  @Delete(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '자료 보관' })
  @ApiOkResponse({ type: DeleteResourceFileResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ResourceFileIdParamDto,
  ): Promise<DeleteResourceFileResponseDto> {
    await this.resourceFileService.archive({
      actorUserId: principal.userId,
      resourceFileId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: '자료 복원 (레벨 100)' })
  @ApiOkResponse({ type: ResourceFileDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ResourceFileIdParamDto,
  ): Promise<ResourceFileDto> {
    const restored = await this.resourceFileService.restore({
      actorUserId: principal.userId,
      resourceFileId: parseIdString(params.id, 'id'),
    });
    return toResourceFileDto(restored);
  }
}

function toResourceFileDto(record: ResourceFileRecord): ResourceFileDto {
  return {
    id: record.id.toString(),
    title: record.title,
    description: record.description,
    category: record.category,
    file_id: record.fileId.toString(),
    created_by_user_id: record.createdByUserId.toString(),
    created_at: record.createdAt.toISOString(),
    file_name: record.fileName,
    file_size: record.fileSize.toString(),
  };
}
