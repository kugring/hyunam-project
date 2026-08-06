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
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';
import { PositionLevelGuard } from '@/identity/positions/position-level.guard';
import { RequirePositionLevel } from '@/identity/positions/position-level.metadata';

import {
  CreateServiceOccurrenceBodyDto,
  DeleteServiceOccurrenceResponseDto,
  ListServiceOccurrencesQueryDto,
  PatchServiceOccurrenceBodyDto,
  ServiceOccurrenceDto,
  ServiceOccurrenceIdParamDto,
  ServiceOccurrenceListResponseDto,
} from './dto/service-occurrences.dto';
import { SERVICE_OCCURRENCE_MANAGE_LEVEL, ServiceOccurrenceService } from './service-occurrence.service';
import { ServiceOccurrenceQueryService } from './service-occurrence-query.service';

@ApiTags('worship-service-occurrences')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship/service-occurrences')
export class ServiceOccurrencesController {
  constructor(
    private readonly occurrenceQueryService: ServiceOccurrenceQueryService,
    private readonly occurrenceService: ServiceOccurrenceService,
  ) {}

  @Get()
  @ApiOperation({ summary: '예배 회차 목록' })
  @ApiOkResponse({ type: ServiceOccurrenceListResponseDto })
  list(
    @Query() query: ListServiceOccurrencesQueryDto,
  ): Promise<ServiceOccurrenceListResponseDto> {
    return this.occurrenceQueryService.listOccurrences({
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post()
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(SERVICE_OCCURRENCE_MANAGE_LEVEL)
  @ApiOperation({ summary: '예배 회차 등록 (레벨 80+)' })
  @ApiOkResponse({ type: ServiceOccurrenceDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateServiceOccurrenceBodyDto,
  ): Promise<ServiceOccurrenceDto> {
    const created = await this.occurrenceService.create({
      actorUserId: principal.userId,
      title: body.title,
      startsAt: new Date(body.starts_at),
      serviceType: body.service_type,
      location: body.location,
    });
    return this.occurrenceQueryService.getOccurrence(created.id);
  }

  @Get(':id')
  @ApiOperation({ summary: '예배 회차 상세' })
  @ApiOkResponse({ type: ServiceOccurrenceDto })
  getOne(@Param() params: ServiceOccurrenceIdParamDto): Promise<ServiceOccurrenceDto> {
    return this.occurrenceQueryService.getOccurrence(parseIdString(params.id, 'id'));
  }

  @Patch(':id')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(SERVICE_OCCURRENCE_MANAGE_LEVEL)
  @ApiOperation({ summary: '예배 회차 수정 (레벨 80+)' })
  @ApiOkResponse({ type: ServiceOccurrenceDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ServiceOccurrenceIdParamDto,
    @Body() body: PatchServiceOccurrenceBodyDto,
  ): Promise<ServiceOccurrenceDto> {
    const occurrenceId = parseIdString(params.id, 'id');
    await this.occurrenceService.update({
      actorUserId: principal.userId,
      serviceOccurrenceId: occurrenceId,
      title: body.title,
      startsAt: body.starts_at === undefined ? undefined : new Date(body.starts_at),
      serviceType: body.service_type,
      location: body.location,
    });
    return this.occurrenceQueryService.getOccurrence(occurrenceId);
  }

  @Delete(':id')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(SERVICE_OCCURRENCE_MANAGE_LEVEL)
  @HttpCode(200)
  @ApiOperation({ summary: '예배 회차 보관 (레벨 80+)' })
  @ApiOkResponse({ type: DeleteServiceOccurrenceResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ServiceOccurrenceIdParamDto,
  ): Promise<DeleteServiceOccurrenceResponseDto> {
    await this.occurrenceService.archive({
      actorUserId: principal.userId,
      serviceOccurrenceId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(SERVICE_OCCURRENCE_MANAGE_LEVEL)
  @HttpCode(200)
  @ApiOperation({ summary: '예배 회차 복원 (레벨 80+)' })
  @ApiOkResponse({ type: ServiceOccurrenceDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ServiceOccurrenceIdParamDto,
  ): Promise<ServiceOccurrenceDto> {
    const occurrenceId = parseIdString(params.id, 'id');
    await this.occurrenceService.restore({
      actorUserId: principal.userId,
      serviceOccurrenceId: occurrenceId,
    });
    return this.occurrenceQueryService.getOccurrence(occurrenceId);
  }
}
