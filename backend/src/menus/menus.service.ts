import { HttpStatus, Injectable } from '@nestjs/common';
import { OptionSelectionMode, PromotionScope } from '@prisma/client';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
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

@Injectable()
export class MenusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  // ── 조회(공개) ────────────────────────────────
  findOrderable() {
    return this.prisma.menu.findMany({
      where: { is_active: true, is_sold_out: false, OR: [{ is_season: null }, { is_season: true }] },
      orderBy: { display_order: 'asc' },
    });
  }

  findOptions(menuId: string) {
    return this.prisma.menuOption.findMany({
      where: { menu_id: menuId },
      include: { option: { include: { group: true } } },
    });
  }

  findAllAdmin() {
    return this.prisma.menu.findMany({ orderBy: { display_order: 'asc' } });
  }

  // ── Menu CRUD ────────────────────────────────
  async createMenu(dto: CreateMenuDto) {
    const menu = await this.prisma.menu.create({ data: dto });
    this.realtime.menuUpdated();
    return menu;
  }

  async updateMenu(id: string, dto: UpdateMenuDto) {
    await this.mustMenu(id);
    const menu = await this.prisma.menu.update({ where: { id }, data: dto });
    this.realtime.menuUpdated();
    return menu;
  }

  async reorderMenus(dto: DisplayOrderDto) {
    await this.prisma.$transaction(
      dto.items.map((i) =>
        this.prisma.menu.update({ where: { id: i.id }, data: { display_order: i.display_order } }),
      ),
    );
    this.realtime.menuUpdated();
    return { ok: true };
  }

  // ── CafeSetting (싱글톤) ──────────────────────
  async getCafeSetting() {
    let s = await this.prisma.cafeSetting.findFirst();
    if (!s) s = await this.prisma.cafeSetting.create({ data: {} });
    return s;
  }

  async updateCafeSetting(dto: UpdateCafeSettingDto) {
    const s = await this.getCafeSetting();
    const updated = await this.prisma.cafeSetting.update({ where: { id: s.id }, data: dto });
    this.realtime.menuUpdated();
    return updated;
  }

  // ── OptionGroup / Option ─────────────────────
  createOptionGroup(dto: CreateOptionGroupDto) {
    return this.prisma.optionGroup.create({ data: dto });
  }

  listOptionGroups() {
    return this.prisma.optionGroup.findMany({
      orderBy: { display_order: 'asc' },
      include: { options: true },
    });
  }

  createOption(dto: CreateOptionDto) {
    return this.prisma.option.create({ data: dto });
  }

  async updateOption(id: string, dto: UpdateOptionDto) {
    const opt = await this.prisma.option.findUnique({ where: { id } });
    if (!opt) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    const updated = await this.prisma.option.update({ where: { id }, data: dto });
    this.realtime.menuUpdated();
    return updated;
  }

  /**
   * 메뉴에 옵션 연결 + is_default 설정.
   * SINGLE 그룹은 메뉴당 기본값 최대 1개(정책 §2.4) — 앱 레벨 검증.
   */
  async linkMenuOptions(menuId: string, dto: LinkMenuOptionsDto) {
    await this.mustMenu(menuId);
    const optionIds = dto.options.map((o) => o.option_id);
    const options = await this.prisma.option.findMany({
      where: { id: { in: optionIds } },
      include: { group: true },
    });
    const optMap = new Map(options.map((o) => [o.id, o]));

    // SINGLE 그룹별 기본값 개수 검증
    const defaultsByGroup = new Map<string, number>();
    for (const link of dto.options) {
      const opt = optMap.get(link.option_id);
      if (!opt) throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, '옵션 없음');
      if (link.is_default && opt.group.selection_mode === OptionSelectionMode.SINGLE) {
        const n = (defaultsByGroup.get(opt.group_id) ?? 0) + 1;
        defaultsByGroup.set(opt.group_id, n);
        if (n > 1) {
          throw new AppException(
            ResponseCode.VALIDATION,
            HttpStatus.BAD_REQUEST,
            'SINGLE 그룹 기본값은 메뉴당 1개',
          );
        }
      }
    }

    await this.prisma.$transaction([
      this.prisma.menuOption.deleteMany({ where: { menu_id: menuId } }),
      ...dto.options.map((o) =>
        this.prisma.menuOption.create({
          data: { menu_id: menuId, option_id: o.option_id, is_default: o.is_default ?? false },
        }),
      ),
    ]);
    this.realtime.menuUpdated();
    return { ok: true };
  }

  // ── Promotion ────────────────────────────────
  createPromotion(dto: CreatePromotionDto) {
    if (dto.scope === PromotionScope.MENU && !dto.menu_id) {
      throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, 'MENU 스코프는 menu_id 필요');
    }
    return this.prisma.promotion.create({
      data: {
        name: dto.name,
        type: dto.type,
        scope: dto.scope,
        menu_id: dto.menu_id ?? null,
        amount_off: dto.amount_off ?? null,
        starts_at: dto.starts_at ? new Date(dto.starts_at) : null,
        ends_at: dto.ends_at ? new Date(dto.ends_at) : null,
      },
    });
  }

  listPromotions() {
    return this.prisma.promotion.findMany({ orderBy: { created_at: 'desc' } });
  }

  async updatePromotion(id: string, dto: UpdatePromotionDto) {
    const p = await this.prisma.promotion.findUnique({ where: { id } });
    if (!p) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return this.prisma.promotion.update({
      where: { id },
      data: {
        name: dto.name,
        is_enabled: dto.is_enabled,
        amount_off: dto.amount_off,
        starts_at: dto.starts_at ? new Date(dto.starts_at) : undefined,
        ends_at: dto.ends_at ? new Date(dto.ends_at) : undefined,
      },
    });
  }

  private async mustMenu(id: string) {
    const menu = await this.prisma.menu.findUnique({ where: { id } });
    if (!menu) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '메뉴 없음');
    return menu;
  }
}
