import {
  Body,
  Controller,
  Delete,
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

import {
  ACCESS_TOKEN_SECURITY_SCHEME,
  parseAmountString,
  parseIdString,
} from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import { CafeKeeperGuard } from '../accounts';
import { CatalogQueryService } from './catalog-query.service';
import {
  CafeOptionDto,
  CreateOptionBodyDto,
  DeleteCatalogResponseDto,
  OptionIdParamDto,
  PatchOptionBodyDto,
} from './dto/catalog.dto';
import { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';

@ApiTags('jraum-options')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard, CafeKeeperGuard)
@Controller('jraum/options')
export class OptionsController {
  constructor(
    private readonly catalogQueryService: CatalogQueryService,
    private readonly catalogLifecycleService: MenuCatalogLifecycleService,
  ) {}

  @Post()
  @ApiOperation({ summary: '옵션 생성' })
  @ApiOkResponse({ type: CafeOptionDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateOptionBodyDto,
  ): Promise<CafeOptionDto> {
    const id = await this.catalogLifecycleService.createOption({
      actorUserId: principal.userId,
      optionGroupId: parseIdString(body.option_group_id, 'option_group_id'),
      name: body.name,
      additionalPrice: parseAmountString(body.additional_price, 'additional_price'),
      isDefault: body.is_default,
      sortOrder: body.sort_order,
    });
    return this.catalogQueryService.getOption(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: '옵션 수정' })
  @ApiOkResponse({ type: CafeOptionDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OptionIdParamDto,
    @Body() body: PatchOptionBodyDto,
  ): Promise<CafeOptionDto> {
    const optionId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.updateOption({
      actorUserId: principal.userId,
      optionId,
      optionGroupId: parseIdString(body.option_group_id, 'option_group_id'),
      name: body.name,
      additionalPrice: parseAmountString(body.additional_price, 'additional_price'),
      isDefault: body.is_default,
      sortOrder: body.sort_order,
    });
    return this.catalogQueryService.getOption(optionId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: '옵션 삭제' })
  @ApiOkResponse({ type: DeleteCatalogResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OptionIdParamDto,
  ): Promise<DeleteCatalogResponseDto> {
    await this.catalogLifecycleService.delete({
      actorUserId: principal.userId,
      entityType: 'CAFE_OPTION',
      entityId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: '옵션 복원' })
  @ApiOkResponse({ type: CafeOptionDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OptionIdParamDto,
  ): Promise<CafeOptionDto> {
    const optionId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.restore({
      actorUserId: principal.userId,
      entityType: 'CAFE_OPTION',
      entityId: optionId,
    });
    return this.catalogQueryService.getOption(optionId);
  }
}
