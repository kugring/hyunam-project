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
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import { formatDateOnly } from './bulletin-query.service';
import { ChurchMediaQueryService } from './church-media-query.service';
import {
  type ChurchMediaRecord,
  ChurchMediaService,
} from './church-media.service';
import {
  ChurchMediaDto,
  ChurchMediaIdParamDto,
  ChurchMediaListResponseDto,
  CreateChurchMediaBodyDto,
  DeleteChurchMediaResponseDto,
  ListChurchMediaQueryDto,
  PatchChurchMediaBodyDto,
} from './dto/church-media.dto';

@ApiTags('church-media')
@Controller('church/media')
export class ChurchMediaController {
  constructor(
    private readonly churchMediaQueryService: ChurchMediaQueryService,
    private readonly churchMediaService: ChurchMediaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'ChurchMedia 목록 (공개)' })
  @ApiOkResponse({ type: ChurchMediaListResponseDto })
  list(@Query() query: ListChurchMediaQueryDto): Promise<ChurchMediaListResponseDto> {
    return this.churchMediaQueryService.listMedia({
      mediaType: query.media_type,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'ChurchMedia 상세 (공개)' })
  @ApiOkResponse({ type: ChurchMediaDto })
  getOne(@Param() params: ChurchMediaIdParamDto): Promise<ChurchMediaDto> {
    return this.churchMediaQueryService.getMedia(parseIdString(params.id, 'id'));
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ChurchMedia 생성' })
  @ApiOkResponse({ type: ChurchMediaDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateChurchMediaBodyDto,
  ): Promise<ChurchMediaDto> {
    const created = await this.churchMediaService.create({
      actorUserId: principal.userId,
      mediaType: body.media_type,
      title: body.title,
      serviceDate: parseServiceDate(body.service_date),
      sourceType: body.source_type,
      externalUrl: body.external_url,
      fileId:
        body.file_id === undefined || body.file_id === null
          ? body.file_id
          : parseIdString(body.file_id, 'file_id'),
      description: body.description,
    });
    return toMediaDto(created);
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'ChurchMedia 수정' })
  @ApiOkResponse({ type: ChurchMediaDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChurchMediaIdParamDto,
    @Body() body: PatchChurchMediaBodyDto,
  ): Promise<ChurchMediaDto> {
    const updated = await this.churchMediaService.update({
      actorUserId: principal.userId,
      churchMediaId: parseIdString(params.id, 'id'),
      mediaType: body.media_type,
      title: body.title,
      serviceDate:
        body.service_date === undefined ? undefined : parseServiceDate(body.service_date),
      description: body.description,
      sourceType: body.source_type,
      externalUrl: body.external_url,
      fileId:
        body.file_id === undefined
          ? undefined
          : body.file_id === null
            ? null
            : parseIdString(body.file_id, 'file_id'),
    });
    return toMediaDto(updated);
  }

  @Delete(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: 'ChurchMedia 보관' })
  @ApiOkResponse({ type: DeleteChurchMediaResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChurchMediaIdParamDto,
  ): Promise<DeleteChurchMediaResponseDto> {
    await this.churchMediaService.archive({
      actorUserId: principal.userId,
      churchMediaId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: 'ChurchMedia 복원 (레벨 100)' })
  @ApiOkResponse({ type: ChurchMediaDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChurchMediaIdParamDto,
  ): Promise<ChurchMediaDto> {
    const restored = await this.churchMediaService.restore({
      actorUserId: principal.userId,
      churchMediaId: parseIdString(params.id, 'id'),
    });
    return toMediaDto(restored);
  }
}

function parseServiceDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function toMediaDto(record: ChurchMediaRecord): ChurchMediaDto {
  return {
    id: record.id.toString(),
    media_type: record.mediaType,
    title: record.title,
    description: record.description,
    service_date: formatDateOnly(record.serviceDate),
    source_type: record.sourceType,
    external_url: record.externalUrl,
    file_id: record.fileId === null ? null : record.fileId.toString(),
    preacher_user_id: record.preacherUserId === null ? null : record.preacherUserId.toString(),
    /*
     * 쓰기 응답은 방금 저장한 값을 그대로 돌려준다 — 조회(`ChurchMediaQueryService`)는
     * 내부 사역자면 '김현암 목사'처럼 직책을 붙여 주지만, 여기서 같은 조인을 하려면
     * 저장 트랜잭션에 관계 조회를 얹어야 한다. 목록을 다시 부르면 완성된 이름이 온다.
     */
    preacher_name: record.preacherName,
    created_by_user_id: record.createdByUserId.toString(),
  };
}
