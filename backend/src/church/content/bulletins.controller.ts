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

import { BulletinQueryService, formatDateOnly } from './bulletin-query.service';
import { BulletinService, type BulletinRecord } from './bulletin.service';
import {
  BulletinDto,
  BulletinIdParamDto,
  BulletinListResponseDto,
  CreateBulletinBodyDto,
  DeleteBulletinResponseDto,
  ListBulletinsQueryDto,
  PatchBulletinBodyDto,
} from './dto/bulletins.dto';

@ApiTags('church-bulletins')
@Controller('church/bulletins')
export class BulletinsController {
  constructor(
    private readonly bulletinQueryService: BulletinQueryService,
    private readonly bulletinService: BulletinService,
  ) {}

  @Get()
  @ApiOperation({ summary: '주보 목록 (공개)' })
  @ApiOkResponse({ type: BulletinListResponseDto })
  list(@Query() query: ListBulletinsQueryDto): Promise<BulletinListResponseDto> {
    return this.bulletinQueryService.listBulletins({
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '주보 등록' })
  @ApiOkResponse({ type: BulletinDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateBulletinBodyDto,
  ): Promise<BulletinDto> {
    const created = await this.bulletinService.create({
      actorUserId: principal.userId,
      title: body.title,
      serviceDate: new Date(body.service_date),
      fileId: parseIdString(body.file_id, 'file_id'),
    });
    return toBulletinDto(created);
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '주보 수정' })
  @ApiOkResponse({ type: BulletinDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: BulletinIdParamDto,
    @Body() body: PatchBulletinBodyDto,
  ): Promise<BulletinDto> {
    const updated = await this.bulletinService.update({
      actorUserId: principal.userId,
      bulletinId: parseIdString(params.id, 'id'),
      title: body.title,
      serviceDate: body.service_date === undefined ? undefined : new Date(body.service_date),
      fileId: body.file_id === undefined ? undefined : parseIdString(body.file_id, 'file_id'),
    });
    return toBulletinDto(updated);
  }

  @Delete(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: '주보 보관' })
  @ApiOkResponse({ type: DeleteBulletinResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: BulletinIdParamDto,
  ): Promise<DeleteBulletinResponseDto> {
    await this.bulletinService.archive({
      actorUserId: principal.userId,
      bulletinId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: '주보 복원 (레벨 100)' })
  @ApiOkResponse({ type: BulletinDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: BulletinIdParamDto,
  ): Promise<BulletinDto> {
    const restored = await this.bulletinService.restore({
      actorUserId: principal.userId,
      bulletinId: parseIdString(params.id, 'id'),
    });
    return toBulletinDto(restored);
  }
}

function toBulletinDto(record: BulletinRecord): BulletinDto {
  return {
    id: record.id.toString(),
    title: record.title,
    // DATE 컬럼이라 시각이 없다. toISOString().slice(0, 10)은 UTC로 밀려 하루 어긋난다.
    service_date: formatDateOnly(record.serviceDate),
    file_id: record.fileId.toString(),
    created_by_user_id: record.createdByUserId.toString(),
  };
}
