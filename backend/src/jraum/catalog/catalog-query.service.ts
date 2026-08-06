import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '@/common/database';

export interface MenuCategoryView {
  id: string;
  name: string;
  sort_order: number;
}

export interface CafeOptionView {
  id: string;
  option_group_id: string;
  name: string;
  additional_price: string;
  is_default: boolean;
  sort_order: number;
}

export interface OptionGroupView {
  id: string;
  name: string;
  required: boolean;
  min_select: number;
  max_select: number;
  options: CafeOptionView[];
}

export interface CafeMenuView {
  id: string;
  category_id: string;
  name: string;
  base_price: string;
  description: string | null;
  image_file_id: string | null;
  sort_order: number;
  option_groups: Array<{
    id: string;
    sort_order: number;
    option_group: OptionGroupView;
  }>;
}

@Injectable()
export class CatalogQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories(): Promise<MenuCategoryView[]> {
    const rows = await this.prisma.menuCategory.findMany({
      where: { deleted_at: null },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true, sort_order: true },
    });
    return rows.map((row) => ({
      id: row.id.toString(),
      name: row.name,
      sort_order: row.sort_order,
    }));
  }

  async listMenus(): Promise<CafeMenuView[]> {
    const rows = await this.prisma.cafeMenu.findMany({
      where: { deleted_at: null },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        category_id: true,
        name: true,
        base_price: true,
        description: true,
        image_file_id: true,
        sort_order: true,
        optionGroups: {
          where: { deleted_at: null, optionGroup: { deleted_at: null } },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            sort_order: true,
            optionGroup: {
              select: {
                id: true,
                name: true,
                required: true,
                min_select: true,
                max_select: true,
                options: {
                  where: { deleted_at: null },
                  orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
                  select: optionSelect,
                },
              },
            },
          },
        },
      },
    });
    return rows.map((row) => ({
      id: row.id.toString(),
      category_id: row.category_id.toString(),
      name: row.name,
      base_price: row.base_price.toString(),
      description: row.description,
      image_file_id: row.image_file_id?.toString() ?? null,
      sort_order: row.sort_order,
      option_groups: row.optionGroups.map((link) => ({
        id: link.id.toString(),
        sort_order: link.sort_order,
        option_group: toOptionGroupView(link.optionGroup),
      })),
    }));
  }

  async getMenu(menuId: bigint): Promise<CafeMenuView> {
    const menus = await this.listMenus();
    const found = menus.find((menu) => menu.id === menuId.toString());
    if (found === undefined) throw new NotFoundException('메뉴를 찾을 수 없습니다.');
    return found;
  }

  async listOptionGroups(): Promise<OptionGroupView[]> {
    const rows = await this.prisma.optionGroup.findMany({
      where: { deleted_at: null },
      orderBy: [{ id: 'asc' }],
      select: {
        id: true,
        name: true,
        required: true,
        min_select: true,
        max_select: true,
        options: {
          where: { deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: optionSelect,
        },
      },
    });
    return rows.map(toOptionGroupView);
  }

  async getOptionGroup(optionGroupId: bigint): Promise<OptionGroupView> {
    const row = await this.prisma.optionGroup.findFirst({
      where: { id: optionGroupId, deleted_at: null },
      select: {
        id: true,
        name: true,
        required: true,
        min_select: true,
        max_select: true,
        options: {
          where: { deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: optionSelect,
        },
      },
    });
    if (row === null) throw new NotFoundException('옵션 그룹을 찾을 수 없습니다.');
    return toOptionGroupView(row);
  }

  async getOption(optionId: bigint): Promise<CafeOptionView> {
    const row = await this.prisma.cafeOption.findFirst({
      where: { id: optionId, deleted_at: null },
      select: optionSelect,
    });
    if (row === null) throw new NotFoundException('옵션을 찾을 수 없습니다.');
    return toOptionView(row);
  }

  async listApplicablePromotions(now = new Date()): Promise<PromotionView[]> {
    const rows = await this.prisma.promotion.findMany({
      where: {
        deleted_at: null,
        starts_at: { lte: now },
        OR: [{ ends_at: null }, { ends_at: { gt: now } }],
      },
      orderBy: [{ priority: 'desc' }, { id: 'asc' }],
      select: promotionSelect,
    });
    return rows.map(toPromotionView);
  }

  async getPromotion(promotionId: bigint): Promise<PromotionView> {
    const row = await this.prisma.promotion.findFirst({
      where: { id: promotionId, deleted_at: null },
      select: promotionSelect,
    });
    if (row === null) throw new NotFoundException('프로모션을 찾을 수 없습니다.');
    return toPromotionView(row);
  }
}

export interface PromotionView {
  id: string;
  name: string;
  promotion_type: string;
  conditions: unknown;
  benefit: unknown;
  starts_at: string;
  ends_at: string | null;
  priority: number;
}

const optionSelect = {
  id: true,
  option_group_id: true,
  name: true,
  additional_price: true,
  is_default: true,
  sort_order: true,
} as const;

const promotionSelect = {
  id: true,
  name: true,
  promotion_type: true,
  conditions: true,
  benefit: true,
  starts_at: true,
  ends_at: true,
  priority: true,
} as const;

function toPromotionView(row: {
  id: bigint;
  name: string;
  promotion_type: string;
  conditions: unknown;
  benefit: unknown;
  starts_at: Date;
  ends_at: Date | null;
  priority: number;
}): PromotionView {
  return {
    id: row.id.toString(),
    name: row.name,
    promotion_type: row.promotion_type,
    conditions: row.conditions,
    benefit: row.benefit,
    starts_at: row.starts_at.toISOString(),
    ends_at: row.ends_at?.toISOString() ?? null,
    priority: row.priority,
  };
}

function toOptionView(row: {
  id: bigint;
  option_group_id: bigint;
  name: string;
  additional_price: bigint;
  is_default: boolean;
  sort_order: number;
}): CafeOptionView {
  return {
    id: row.id.toString(),
    option_group_id: row.option_group_id.toString(),
    name: row.name,
    additional_price: row.additional_price.toString(),
    is_default: row.is_default,
    sort_order: row.sort_order,
  };
}

function toOptionGroupView(row: {
  id: bigint;
  name: string;
  required: boolean;
  min_select: number;
  max_select: number;
  options: Array<{
    id: bigint;
    option_group_id: bigint;
    name: string;
    additional_price: bigint;
    is_default: boolean;
    sort_order: number;
  }>;
}): OptionGroupView {
  return {
    id: row.id.toString(),
    name: row.name,
    required: row.required,
    min_select: row.min_select,
    max_select: row.max_select,
    options: row.options.map(toOptionView),
  };
}
