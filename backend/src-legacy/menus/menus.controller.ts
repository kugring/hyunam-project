import { Body, Controller, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CreateMenuDto,
  CreateOptionDto,
  CreateOptionGroupDto,
  CreatePromotionDto,
  DisplayOrderDto,
  LinkMenuOptionsDto,
  UpdateCafeSettingDto,
  UpdateMenuDto,
  UpdateOptionDto,
  UpdatePromotionDto,
} from './dto/menu.dto';
import { MenusService } from './menus.service';

@Controller()
export class MenusController {
  constructor(private readonly menus: MenusService) {}

  // ── 공개 조회 ─────────────────────────────────
  @Get('menus')
  list() {
    return this.menus.findOrderable();
  }

  @Get('menus/:id/options')
  options(@Param('id') id: string) {
    return this.menus.findOptions(id);
  }

  // ── 관리 (CAFE_KEEPER) ────────────────────────
  @Get('menus/admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  adminList() {
    return this.menus.findAllAdmin();
  }

  @Post('menus')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  createMenu(@Body() dto: CreateMenuDto) {
    return this.menus.createMenu(dto);
  }

  @Patch('menus/display-order')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  reorder(@Body() dto: DisplayOrderDto) {
    return this.menus.reorderMenus(dto);
  }

  @Patch('menus/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  updateMenu(@Param('id') id: string, @Body() dto: UpdateMenuDto) {
    return this.menus.updateMenu(id, dto);
  }

  @Put('menus/:id/options')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  linkOptions(@Param('id') id: string, @Body() dto: LinkMenuOptionsDto) {
    return this.menus.linkMenuOptions(id, dto);
  }

  @Get('cafe-settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  getSetting() {
    return this.menus.getCafeSetting();
  }

  @Patch('cafe-settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  updateSetting(@Body() dto: UpdateCafeSettingDto) {
    return this.menus.updateCafeSetting(dto);
  }

  @Get('option-groups')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  listGroups() {
    return this.menus.listOptionGroups();
  }

  @Post('option-groups')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  createGroup(@Body() dto: CreateOptionGroupDto) {
    return this.menus.createOptionGroup(dto);
  }

  @Post('options')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  createOption(@Body() dto: CreateOptionDto) {
    return this.menus.createOption(dto);
  }

  @Patch('options/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  updateOption(@Param('id') id: string, @Body() dto: UpdateOptionDto) {
    return this.menus.updateOption(id, dto);
  }

  @Get('promotions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  listPromotions() {
    return this.menus.listPromotions();
  }

  @Post('promotions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  createPromotion(@Body() dto: CreatePromotionDto) {
    return this.menus.createPromotion(dto);
  }

  @Patch('promotions/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  updatePromotion(@Param('id') id: string, @Body() dto: UpdatePromotionDto) {
    return this.menus.updatePromotion(id, dto);
  }
}
