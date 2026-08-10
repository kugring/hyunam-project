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
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import { CafeKeeperGuard } from '../accounts';
import { CatalogQueryService } from './catalog-query.service';
import {
  CreatePromotionBodyDto,
  DeletePromotionResponseDto,
  PatchPromotionBodyDto,
  PromotionDto,
  PromotionIdParamDto,
  PromotionListResponseDto,
} from './dto/promotions.dto';
import { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';

@ApiTags('jraum-promotions')
@Controller('jraum/promotions')
export class PromotionsController {
  constructor(
    private readonly catalogQueryService: CatalogQueryService,
    private readonly catalogLifecycleService: MenuCatalogLifecycleService,
  ) {}

  @Get()
  @ApiOperation({ summary: '적용 가능 프로모션' })
  @ApiOkResponse({ type: PromotionListResponseDto })
  async list(): Promise<PromotionListResponseDto> {
    return {
      items: (await this.catalogQueryService.listApplicablePromotions()) as PromotionDto[],
    };
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '프로모션 생성' })
  @ApiOkResponse({ type: PromotionDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreatePromotionBodyDto,
  ): Promise<PromotionDto> {
    const id = await this.catalogLifecycleService.createPromotion({
      actorUserId: principal.userId,
      name: body.name,
      promotionType: body.promotion_type,
      conditions: body.conditions,
      benefit: body.benefit,
      startsAt: new Date(body.starts_at),
      endsAt: body.ends_at === undefined || body.ends_at === null ? body.ends_at : new Date(body.ends_at),
      priority: body.priority,
    });
    return (await this.catalogQueryService.getPromotion(id)) as PromotionDto;
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '조건·혜택 수정' })
  @ApiOkResponse({ type: PromotionDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PromotionIdParamDto,
    @Body() body: PatchPromotionBodyDto,
  ): Promise<PromotionDto> {
    const promotionId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.updatePromotion({
      actorUserId: principal.userId,
      promotionId,
      name: body.name,
      promotionType: body.promotion_type,
      conditions: body.conditions,
      benefit: body.benefit,
      startsAt: new Date(body.starts_at),
      endsAt: body.ends_at === undefined || body.ends_at === null ? body.ends_at : new Date(body.ends_at),
      priority: body.priority,
    });
    return (await this.catalogQueryService.getPromotion(promotionId)) as PromotionDto;
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '프로모션 중지' })
  @ApiOkResponse({ type: DeletePromotionResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PromotionIdParamDto,
  ): Promise<DeletePromotionResponseDto> {
    await this.catalogLifecycleService.delete({
      actorUserId: principal.userId,
      entityType: 'PROMOTION',
      entityId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '프로모션 복원' })
  @ApiOkResponse({ type: PromotionDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PromotionIdParamDto,
  ): Promise<PromotionDto> {
    const promotionId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.restore({
      actorUserId: principal.userId,
      entityType: 'PROMOTION',
      entityId: promotionId,
    });
    return (await this.catalogQueryService.getPromotion(promotionId)) as PromotionDto;
  }
}
