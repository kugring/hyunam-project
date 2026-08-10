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
  CafeMenuDto,
  CafeMenuListResponseDto,
  CreateMenuBodyDto,
  DeleteCatalogResponseDto,
  MenuCategoryListResponseDto,
  MenuIdParamDto,
  PatchMenuBodyDto,
} from './dto/catalog.dto';
import { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';

@ApiTags('jraum-menus')
@Controller()
export class MenusController {
  constructor(
    private readonly catalogQueryService: CatalogQueryService,
    private readonly catalogLifecycleService: MenuCatalogLifecycleService,
  ) {}

  @Get('jraum/menu-categories')
  @ApiOperation({ summary: '카테고리 목록' })
  @ApiOkResponse({ type: MenuCategoryListResponseDto })
  async listCategories(): Promise<MenuCategoryListResponseDto> {
    return { items: await this.catalogQueryService.listCategories() };
  }

  @Get('jraum/menus')
  @ApiOperation({ summary: '판매 메뉴·옵션 목록' })
  @ApiOkResponse({ type: CafeMenuListResponseDto })
  async listMenus(): Promise<CafeMenuListResponseDto> {
    return { items: await this.catalogQueryService.listMenus() };
  }

  @Post('jraum/menus')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '메뉴 생성' })
  @ApiOkResponse({ type: CafeMenuDto })
  async createMenu(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateMenuBodyDto,
  ): Promise<CafeMenuDto> {
    const id = await this.catalogLifecycleService.createMenu({
      actorUserId: principal.userId,
      categoryId: parseIdString(body.category_id, 'category_id'),
      name: body.name,
      basePrice: parseAmountString(body.base_price, 'base_price'),
      description: body.description,
      imageFileId:
        body.image_file_id === undefined || body.image_file_id === null
          ? body.image_file_id
          : parseIdString(body.image_file_id, 'image_file_id'),
      sortOrder: body.sort_order,
    });
    return this.catalogQueryService.getMenu(id);
  }

  @Patch('jraum/menus/:id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '메뉴 수정' })
  @ApiOkResponse({ type: CafeMenuDto })
  async patchMenu(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: MenuIdParamDto,
    @Body() body: PatchMenuBodyDto,
  ): Promise<CafeMenuDto> {
    const menuId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.updateMenu({
      actorUserId: principal.userId,
      menuId,
      categoryId: parseIdString(body.category_id, 'category_id'),
      name: body.name,
      basePrice: parseAmountString(body.base_price, 'base_price'),
      description: body.description,
      imageFileId:
        body.image_file_id === undefined || body.image_file_id === null
          ? body.image_file_id
          : parseIdString(body.image_file_id, 'image_file_id'),
      sortOrder: body.sort_order,
    });
    return this.catalogQueryService.getMenu(menuId);
  }

  @Delete('jraum/menus/:id')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '품절·판매 중지' })
  @ApiOkResponse({ type: DeleteCatalogResponseDto })
  async removeMenu(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: MenuIdParamDto,
  ): Promise<DeleteCatalogResponseDto> {
    await this.catalogLifecycleService.delete({
      actorUserId: principal.userId,
      entityType: 'CAFE_MENU',
      entityId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post('jraum/menus/:id/restore')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '재판매' })
  @ApiOkResponse({ type: CafeMenuDto })
  async restoreMenu(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: MenuIdParamDto,
  ): Promise<CafeMenuDto> {
    const menuId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.restore({
      actorUserId: principal.userId,
      entityType: 'CAFE_MENU',
      entityId: menuId,
    });
    return this.catalogQueryService.getMenu(menuId);
  }
}
