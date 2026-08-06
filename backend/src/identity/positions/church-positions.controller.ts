import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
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

import { ChurchPositionLifecycleService } from './church-position-lifecycle.service';
import {
  ChurchPositionDto,
  ChurchPositionIdParamDto,
  ChurchPositionListResponseDto,
  CreateChurchPositionBodyDto,
  DeleteChurchPositionResponseDto,
  PatchChurchPositionBodyDto,
} from './dto/church-positions.dto';
import { PositionLevelGuard } from './position-level.guard';
import { RequirePositionLevel } from './position-level.metadata';

@ApiTags('church-positions')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('church/positions')
export class ChurchPositionsController {
  constructor(private readonly churchPositionLifecycleService: ChurchPositionLifecycleService) {}

  @Get()
  @ApiOperation({ summary: '직책 목록' })
  @ApiOkResponse({ type: ChurchPositionListResponseDto })
  list(): Promise<ChurchPositionListResponseDto> {
    return this.churchPositionLifecycleService.listPositions();
  }

  @Post()
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(100)
  @ApiOperation({ summary: '직책 생성 (레벨 100)' })
  @ApiOkResponse({ type: ChurchPositionDto })
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateChurchPositionBodyDto,
  ): Promise<ChurchPositionDto> {
    return this.churchPositionLifecycleService.createPosition(principal.userId, body);
  }

  @Patch(':id')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(100)
  @ApiOperation({ summary: '직책 수정 (레벨 100)' })
  @ApiOkResponse({ type: ChurchPositionDto })
  patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChurchPositionIdParamDto,
    @Body() body: PatchChurchPositionBodyDto,
  ): Promise<ChurchPositionDto> {
    return this.churchPositionLifecycleService.patchPosition(
      principal.userId,
      parseIdString(params.id, 'id'),
      body,
    );
  }

  @Delete(':id')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: '직책 삭제 (레벨 100)' })
  @ApiOkResponse({ type: DeleteChurchPositionResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChurchPositionIdParamDto,
  ): Promise<DeleteChurchPositionResponseDto> {
    await this.churchPositionLifecycleService.deletePosition(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
    return { deleted: true };
  }

  @Post(':id/restore')
  @UseGuards(PositionLevelGuard)
  @RequirePositionLevel(100)
  @HttpCode(200)
  @ApiOperation({ summary: '직책 복원 (레벨 100)' })
  @ApiOkResponse({ type: ChurchPositionDto })
  restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: ChurchPositionIdParamDto,
  ): Promise<ChurchPositionDto> {
    return this.churchPositionLifecycleService.restorePosition(
      principal.userId,
      parseIdString(params.id, 'id'),
    );
  }
}
