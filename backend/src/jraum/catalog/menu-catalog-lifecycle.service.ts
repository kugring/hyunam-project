import { Injectable } from '@nestjs/common';
import { CafeAccountType, FileAccessScope, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  CatalogConflictError,
  CatalogInputError,
  CatalogNotFoundError,
  CatalogPermissionError,
} from './catalog.errors';
import { PromotionPolicy, type PromotionRecord } from './promotion-policy';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export type CatalogEntityType =
  | 'MENU_CATEGORY'
  | 'CAFE_MENU'
  | 'OPTION_GROUP'
  | 'CAFE_OPTION'
  | 'MENU_OPTION_GROUP'
  | 'PROMOTION';

export interface CatalogActorInput {
  actorUserId: bigint;
}

export interface CreateMenuCategoryInput extends CatalogActorInput {
  name: string;
  sortOrder: number;
}

export interface UpdateMenuCategoryInput extends CreateMenuCategoryInput {
  categoryId: bigint;
}

export interface CreateCafeMenuInput extends CatalogActorInput {
  categoryId: bigint;
  name: string;
  basePrice: bigint;
  description?: string | null;
  imageFileId?: bigint | null;
  sortOrder: number;
}

export interface UpdateCafeMenuInput extends CreateCafeMenuInput {
  menuId: bigint;
}

export interface CreateOptionGroupInput extends CatalogActorInput {
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
}

export interface UpdateOptionGroupInput extends CreateOptionGroupInput {
  optionGroupId: bigint;
}

export interface CreateCafeOptionInput extends CatalogActorInput {
  optionGroupId: bigint;
  name: string;
  additionalPrice: bigint;
  isDefault: boolean;
  sortOrder: number;
}

export interface UpdateCafeOptionInput extends CreateCafeOptionInput {
  optionId: bigint;
}

export interface AttachMenuOptionGroupInput extends CatalogActorInput {
  menuId: bigint;
  optionGroupId: bigint;
  sortOrder: number;
}

export interface PromotionMutationInput extends CatalogActorInput {
  name: string;
  promotionType: string;
  conditions: unknown;
  benefit: unknown;
  startsAt: Date;
  endsAt?: Date | null;
  priority: number;
}

export interface UpdatePromotionInput extends PromotionMutationInput {
  promotionId: bigint;
}

export interface CatalogAvailabilityInput extends CatalogActorInput {
  entityType: CatalogEntityType;
  entityId: bigint;
}

interface CatalogAvailabilityDelegate {
  findFirst(input: {
    where: { id: bigint; deleted_at: null | { not: null } };
    select: { id: true };
  }): Promise<{ id: bigint } | null>;
  updateMany(input: {
    where: { id: bigint; deleted_at: null | { not: null } };
    data: { deleted_at: Date | null };
  }): Promise<{ count: number }>;
}

@Injectable()
export class MenuCatalogLifecycleService {
  private readonly promotionPolicy = new PromotionPolicy();

  constructor(private readonly prisma: PrismaService) {}

  createCategory(input: CreateMenuCategoryInput, now = new Date()): Promise<bigint> {
    const name = this.name(input.name, 100);
    this.sortOrder(input.sortOrder);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      const category = await transaction.menuCategory.create({
        data: { name, sort_order: input.sortOrder },
        select: { id: true },
      });
      await this.records(transaction, input.actorUserId, 'MENU_CATEGORY_CREATED', 'MENU_CATEGORY', category.id, now);
      return category.id;
    });
  }

  updateCategory(input: UpdateMenuCategoryInput, now = new Date()): Promise<void> {
    this.id(input.categoryId, 'categoryId');
    const name = this.name(input.name, 100);
    this.sortOrder(input.sortOrder);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      await this.requireActive(this.delegate(transaction, 'MENU_CATEGORY'), input.categoryId, 'MenuCategory');
      await this.casUpdate(
        transaction.menuCategory.updateMany({
          where: { id: input.categoryId, deleted_at: null },
          data: { name, sort_order: input.sortOrder },
        }),
        'MenuCategory 수정 경쟁이 발생했습니다.',
      );
      await this.records(transaction, input.actorUserId, 'MENU_CATEGORY_UPDATED', 'MENU_CATEGORY', input.categoryId, now);
    });
  }

  createMenu(input: CreateCafeMenuInput, now = new Date()): Promise<bigint> {
    const data = this.menuData(input);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      await this.requireActive(this.delegate(transaction, 'MENU_CATEGORY'), input.categoryId, 'MenuCategory');
      await this.requirePublicImage(transaction, input.imageFileId);
      const menu = await transaction.cafeMenu.create({ data, select: { id: true } });
      await this.records(transaction, input.actorUserId, 'CAFE_MENU_CREATED', 'CAFE_MENU', menu.id, now);
      return menu.id;
    });
  }

  updateMenu(input: UpdateCafeMenuInput, now = new Date()): Promise<void> {
    this.id(input.menuId, 'menuId');
    const data = this.menuData(input);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      await Promise.all([
        this.requireActive(this.delegate(transaction, 'CAFE_MENU'), input.menuId, 'CafeMenu'),
        this.requireActive(this.delegate(transaction, 'MENU_CATEGORY'), input.categoryId, 'MenuCategory'),
        this.requirePublicImage(transaction, input.imageFileId),
      ]);
      await this.casUpdate(
        transaction.cafeMenu.updateMany({
          where: { id: input.menuId, deleted_at: null },
          data,
        }),
        'CafeMenu 수정 경쟁이 발생했습니다.',
      );
      await this.records(transaction, input.actorUserId, 'CAFE_MENU_UPDATED', 'CAFE_MENU', input.menuId, now);
    });
  }

  createOptionGroup(input: CreateOptionGroupInput, now = new Date()): Promise<bigint> {
    const data = this.optionGroupData(input);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      const group = await transaction.optionGroup.create({ data, select: { id: true } });
      await this.records(transaction, input.actorUserId, 'OPTION_GROUP_CREATED', 'OPTION_GROUP', group.id, now);
      return group.id;
    });
  }

  updateOptionGroup(input: UpdateOptionGroupInput, now = new Date()): Promise<void> {
    this.id(input.optionGroupId, 'optionGroupId');
    const data = this.optionGroupData(input);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      await this.requireActive(this.delegate(transaction, 'OPTION_GROUP'), input.optionGroupId, 'OptionGroup');
      await this.casUpdate(
        transaction.optionGroup.updateMany({
          where: { id: input.optionGroupId, deleted_at: null },
          data,
        }),
        'OptionGroup 수정 경쟁이 발생했습니다.',
      );
      await this.requireDefaultsIfAttached(transaction, input.optionGroupId);
      await this.records(transaction, input.actorUserId, 'OPTION_GROUP_UPDATED', 'OPTION_GROUP', input.optionGroupId, now);
    });
  }

  createOption(input: CreateCafeOptionInput, now = new Date()): Promise<bigint> {
    const data = this.optionData(input);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      await this.requireActive(this.delegate(transaction, 'OPTION_GROUP'), input.optionGroupId, 'OptionGroup');
      const option = await transaction.cafeOption.create({ data, select: { id: true } });
      await this.requireDefaultsIfAttached(transaction, input.optionGroupId);
      await this.records(transaction, input.actorUserId, 'CAFE_OPTION_CREATED', 'CAFE_OPTION', option.id, now);
      return option.id;
    });
  }

  updateOption(input: UpdateCafeOptionInput, now = new Date()): Promise<void> {
    this.id(input.optionId, 'optionId');
    const data = this.optionData(input);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      const current = await transaction.cafeOption.findFirst({
        where: { id: input.optionId, deleted_at: null },
        select: { id: true, option_group_id: true },
      });
      if (current === null) throw new CatalogNotFoundError('활성 CafeOption이 없습니다.');
      await this.requireActive(this.delegate(transaction, 'OPTION_GROUP'), input.optionGroupId, 'OptionGroup');
      await this.casUpdate(
        transaction.cafeOption.updateMany({
          where: { id: input.optionId, deleted_at: null },
          data,
        }),
        'CafeOption 수정 경쟁이 발생했습니다.',
      );
      await Promise.all([
        this.requireDefaultsIfAttached(transaction, current.option_group_id),
        current.option_group_id === input.optionGroupId
          ? Promise.resolve()
          : this.requireDefaultsIfAttached(transaction, input.optionGroupId),
      ]);
      await this.records(transaction, input.actorUserId, 'CAFE_OPTION_UPDATED', 'CAFE_OPTION', input.optionId, now);
    });
  }

  attachOptionGroup(input: AttachMenuOptionGroupInput, now = new Date()): Promise<bigint> {
    this.id(input.menuId, 'menuId');
    this.id(input.optionGroupId, 'optionGroupId');
    this.sortOrder(input.sortOrder);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      await Promise.all([
        this.requireActive(this.delegate(transaction, 'CAFE_MENU'), input.menuId, 'CafeMenu'),
        this.requireActive(this.delegate(transaction, 'OPTION_GROUP'), input.optionGroupId, 'OptionGroup'),
      ]);
      await this.assertDefaultRange(transaction, input.optionGroupId);
      const history = await transaction.cafeMenuOptionGroup.findFirst({
        where: { menu_id: input.menuId, option_group_id: input.optionGroupId },
        select: { id: true, deleted_at: true },
      });
      if (history?.deleted_at === null) {
        throw new CatalogConflictError('메뉴에 활성 OptionGroup이 이미 연결되어 있습니다.');
      }
      let id: bigint;
      if (history === null) {
        const created = await transaction.cafeMenuOptionGroup.create({
          data: {
            menu_id: input.menuId,
            option_group_id: input.optionGroupId,
            sort_order: input.sortOrder,
          },
          select: { id: true },
        });
        id = created.id;
      } else {
        const restored = await transaction.cafeMenuOptionGroup.updateMany({
          where: { id: history.id, deleted_at: { not: null } },
          data: { deleted_at: null, sort_order: input.sortOrder },
        });
        if (restored.count !== 1) throw new CatalogConflictError('메뉴 옵션 연결 복원 경쟁이 발생했습니다.');
        id = history.id;
      }
      await this.records(transaction, input.actorUserId, 'MENU_OPTION_GROUP_ATTACHED', 'MENU_OPTION_GROUP', id, now);
      return id;
    });
  }

  createPromotion(input: PromotionMutationInput, now = new Date()): Promise<bigint> {
    const data = this.promotionData(input, 1n);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      const promotion = await transaction.promotion.create({ data, select: { id: true } });
      await this.records(transaction, input.actorUserId, 'PROMOTION_CREATED', 'PROMOTION', promotion.id, now);
      return promotion.id;
    });
  }

  updatePromotion(input: UpdatePromotionInput, now = new Date()): Promise<void> {
    this.id(input.promotionId, 'promotionId');
    const data = this.promotionData(input, input.promotionId);
    return this.mutate(input.actorUserId, now, async (transaction) => {
      await this.requireActive(this.delegate(transaction, 'PROMOTION'), input.promotionId, 'Promotion');
      await this.casUpdate(
        transaction.promotion.updateMany({
          where: { id: input.promotionId, deleted_at: null },
          data,
        }),
        'Promotion 수정 경쟁이 발생했습니다.',
      );
      await this.records(transaction, input.actorUserId, 'PROMOTION_UPDATED', 'PROMOTION', input.promotionId, now);
    });
  }

  delete(input: CatalogAvailabilityInput, now = new Date()): Promise<void> {
    return this.setAvailability(input, now, true);
  }

  restore(input: CatalogAvailabilityInput, now = new Date()): Promise<void> {
    return this.setAvailability(input, now, false);
  }

  private setAvailability(
    input: CatalogAvailabilityInput,
    now: Date,
    deleting: boolean,
  ): Promise<void> {
    this.id(input.entityId, 'entityId');
    return this.mutate(input.actorUserId, now, async (transaction) => {
      const delegate = this.delegate(transaction, input.entityType);
      const record = await delegate.findFirst({
        where: { id: input.entityId, deleted_at: deleting ? null : { not: null } },
        select: { id: true },
      });
      if (record === null) {
        throw new CatalogNotFoundError(
          deleting ? '활성 카탈로그 엔티티가 없습니다.' : '삭제 카탈로그 엔티티가 없습니다.',
        );
      }
      if (input.entityType === 'MENU_CATEGORY') {
        const activeMenu = await transaction.cafeMenu.findFirst({
          where: { category_id: input.entityId, deleted_at: null },
          select: { id: true },
        });
        if (deleting && activeMenu !== null) {
          throw new CatalogConflictError('활성 메뉴가 있는 카테고리는 삭제할 수 없습니다.');
        }
      } else if (input.entityType === 'OPTION_GROUP' && deleting) {
        const activeLink = await transaction.cafeMenuOptionGroup.findFirst({
          where: { option_group_id: input.entityId, deleted_at: null },
          select: { id: true },
        });
        if (activeLink !== null) {
          throw new CatalogConflictError('활성 메뉴 연결이 있는 OptionGroup은 삭제할 수 없습니다.');
        }
      }
      if (!deleting) await this.requireRestoreDependencies(transaction, input);
      const updated = await delegate.updateMany({
        where: { id: input.entityId, deleted_at: deleting ? null : { not: null } },
        data: { deleted_at: deleting ? now : null },
      });
      if (updated.count !== 1) throw new CatalogConflictError('카탈로그 삭제·복원 경쟁이 발생했습니다.');
      if (input.entityType === 'CAFE_OPTION') {
        const option = await transaction.cafeOption.findFirst({
          where: { id: input.entityId },
          select: { option_group_id: true },
        });
        if (option !== null) await this.requireDefaultsIfAttached(transaction, option.option_group_id);
      }
      await this.records(
        transaction,
        input.actorUserId,
        `${input.entityType}_${deleting ? 'DELETED' : 'RESTORED'}`,
        input.entityType,
        input.entityId,
        now,
      );
    });
  }

  private async requireRestoreDependencies(
    transaction: Prisma.TransactionClient,
    input: CatalogAvailabilityInput,
  ): Promise<void> {
    if (input.entityType === 'CAFE_MENU') {
      const menu = await transaction.cafeMenu.findFirst({
        where: { id: input.entityId },
        select: { category_id: true, image_file_id: true },
      });
      if (menu === null) throw new CatalogNotFoundError('CafeMenu 이력이 없습니다.');
      await Promise.all([
        this.requireActive(this.delegate(transaction, 'MENU_CATEGORY'), menu.category_id, 'MenuCategory'),
        this.requirePublicImage(transaction, menu.image_file_id),
      ]);
    } else if (input.entityType === 'CAFE_OPTION') {
      const option = await transaction.cafeOption.findFirst({
        where: { id: input.entityId },
        select: { option_group_id: true },
      });
      if (option === null) throw new CatalogNotFoundError('CafeOption 이력이 없습니다.');
      await this.requireActive(this.delegate(transaction, 'OPTION_GROUP'), option.option_group_id, 'OptionGroup');
    } else if (input.entityType === 'MENU_OPTION_GROUP') {
      const link = await transaction.cafeMenuOptionGroup.findFirst({
        where: { id: input.entityId },
        select: { menu_id: true, option_group_id: true },
      });
      if (link === null) throw new CatalogNotFoundError('메뉴 옵션 연결 이력이 없습니다.');
      await Promise.all([
        this.requireActive(this.delegate(transaction, 'CAFE_MENU'), link.menu_id, 'CafeMenu'),
        this.requireActive(this.delegate(transaction, 'OPTION_GROUP'), link.option_group_id, 'OptionGroup'),
      ]);
      await this.assertDefaultRange(transaction, link.option_group_id);
      const conflict = await transaction.cafeMenuOptionGroup.findFirst({
        where: {
          menu_id: link.menu_id,
          option_group_id: link.option_group_id,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (conflict !== null) throw new CatalogConflictError('활성 메뉴 옵션 연결이 이미 있습니다.');
    }
  }

  private async requireDefaultsIfAttached(
    transaction: Prisma.TransactionClient,
    optionGroupId: bigint,
  ): Promise<void> {
    const attached = await transaction.cafeMenuOptionGroup.findFirst({
      where: {
        option_group_id: optionGroupId,
        deleted_at: null,
        menu: { deleted_at: null },
      },
      select: { id: true },
    });
    if (attached !== null) await this.assertDefaultRange(transaction, optionGroupId);
  }

  private async assertDefaultRange(
    transaction: Prisma.TransactionClient,
    optionGroupId: bigint,
  ): Promise<void> {
    const group = await transaction.optionGroup.findFirst({
      where: { id: optionGroupId, deleted_at: null },
      select: {
        min_select: true,
        max_select: true,
        options: {
          where: { deleted_at: null, is_default: true },
          select: { id: true },
        },
      },
    });
    if (group === null) throw new CatalogNotFoundError('활성 OptionGroup이 없습니다.');
    if (group.options.length < group.min_select || group.options.length > group.max_select) {
      throw new CatalogConflictError('활성 기본 옵션 수가 min_select~max_select 범위를 벗어납니다.');
    }
  }

  private async requirePublicImage(
    transaction: Prisma.TransactionClient,
    imageFileId: bigint | null | undefined,
  ): Promise<void> {
    if (imageFileId === null || imageFileId === undefined) return;
    this.id(imageFileId, 'imageFileId');
    const file = await transaction.fileObject.findFirst({
      where: { id: imageFileId, access_scope: FileAccessScope.PUBLIC, deleted_at: null },
      select: { id: true },
    });
    if (file === null) throw new CatalogConflictError('활성 PUBLIC 메뉴 이미지가 필요합니다.');
  }

  private menuData(input: CreateCafeMenuInput) {
    this.id(input.categoryId, 'categoryId');
    this.money(input.basePrice, 'basePrice');
    this.sortOrder(input.sortOrder);
    const description = input.description?.trim() || null;
    if (description !== null && description.length > 10_000) {
      throw new CatalogInputError('description은 10,000자 이하여야 합니다.');
    }
    return {
      category_id: input.categoryId,
      name: this.name(input.name, 150),
      base_price: input.basePrice,
      description,
      image_file_id: input.imageFileId ?? null,
      sort_order: input.sortOrder,
    };
  }

  private optionGroupData(input: CreateOptionGroupInput) {
    this.selectionRange(input.required, input.minSelect, input.maxSelect);
    return {
      name: this.name(input.name, 100),
      required: input.required,
      min_select: input.minSelect,
      max_select: input.maxSelect,
    };
  }

  private optionData(input: CreateCafeOptionInput) {
    this.id(input.optionGroupId, 'optionGroupId');
    this.money(input.additionalPrice, 'additionalPrice');
    this.sortOrder(input.sortOrder);
    return {
      option_group_id: input.optionGroupId,
      name: this.name(input.name, 100),
      additional_price: input.additionalPrice,
      is_default: input.isDefault,
      sort_order: input.sortOrder,
    };
  }

  private promotionData(input: PromotionMutationInput, id: bigint) {
    const name = this.name(input.name, 150);
    if (!Number.isInteger(input.priority)) throw new CatalogInputError('priority는 정수여야 합니다.');
    if (
      Number.isNaN(input.startsAt.getTime()) ||
      (input.endsAt !== null &&
        input.endsAt !== undefined &&
        (Number.isNaN(input.endsAt.getTime()) || input.endsAt <= input.startsAt))
    ) {
      throw new CatalogInputError('Promotion 기간이 유효하지 않습니다.');
    }
    const record: PromotionRecord = {
      id,
      name,
      promotion_type: input.promotionType,
      conditions: input.conditions,
      benefit: input.benefit,
      priority: input.priority,
    };
    this.promotionPolicy.parse(record);
    return {
      name,
      promotion_type: input.promotionType,
      conditions: input.conditions as Prisma.InputJsonValue,
      benefit: input.benefit as Prisma.InputJsonValue,
      starts_at: input.startsAt,
      ends_at: input.endsAt ?? null,
      priority: input.priority,
    };
  }

  private mutate<T>(
    actorUserId: bigint,
    now: Date,
    callback: (transaction: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    this.id(actorUserId, 'actorUserId');
    if (Number.isNaN(now.getTime())) throw new CatalogInputError('처리 시각이 유효하지 않습니다.');
    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireKeeper(transaction, actorUserId);
        return callback(transaction);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ).catch((error: unknown) => {
      if (this.isPrismaError(error, 'P2002')) {
        throw new CatalogConflictError('카탈로그 활성 고유성 충돌이 발생했습니다.');
      }
      if (this.isPrismaError(error, 'P2034')) {
        throw new CatalogConflictError('카탈로그 직렬화 경쟁이 발생했습니다.');
      }
      throw error;
    });
  }

  private async requireKeeper(transaction: Prisma.TransactionClient, actorUserId: bigint) {
    const keeper = await transaction.user.findFirst({
      where: {
        id: actorUserId,
        deleted_at: null,
        cafeAccounts: {
          some: {
            account_type: CafeAccountType.USER,
            is_keeper: true,
            deleted_at: null,
          },
        },
      },
      select: { id: true },
    });
    if (keeper === null) throw new CatalogPermissionError('활성 카페지기 User가 필요합니다.');
  }

  private records(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    action: string,
    targetType: CatalogEntityType,
    targetId: bigint,
    now: Date,
  ) {
    return Promise.all([
      transaction.auditLog.create({
        data: {
          actor_user_id: actorUserId,
          action,
          target_type: targetType,
          target_id: targetId,
          occurred_at: now,
        },
      }),
      transaction.outboxEvent.create({
        data: {
          aggregate_type: targetType,
          aggregate_id: targetId,
          event_type: 'CAFE_CATALOG_CHANGED',
          payload: { targetType, targetId: targetId.toString(10), action, occurredAt: now.toISOString() },
        },
      }),
    ]);
  }

  private delegate(
    transaction: Prisma.TransactionClient,
    type: CatalogEntityType,
  ): CatalogAvailabilityDelegate {
    switch (type) {
      case 'MENU_CATEGORY':
        return {
          findFirst: (input) => transaction.menuCategory.findFirst(input),
          updateMany: (input) => transaction.menuCategory.updateMany(input),
        };
      case 'CAFE_MENU':
        return {
          findFirst: (input) => transaction.cafeMenu.findFirst(input),
          updateMany: (input) => transaction.cafeMenu.updateMany(input),
        };
      case 'OPTION_GROUP':
        return {
          findFirst: (input) => transaction.optionGroup.findFirst(input),
          updateMany: (input) => transaction.optionGroup.updateMany(input),
        };
      case 'CAFE_OPTION':
        return {
          findFirst: (input) => transaction.cafeOption.findFirst(input),
          updateMany: (input) => transaction.cafeOption.updateMany(input),
        };
      case 'MENU_OPTION_GROUP':
        return {
          findFirst: (input) => transaction.cafeMenuOptionGroup.findFirst(input),
          updateMany: (input) => transaction.cafeMenuOptionGroup.updateMany(input),
        };
      case 'PROMOTION':
        return {
          findFirst: (input) => transaction.promotion.findFirst(input),
          updateMany: (input) => transaction.promotion.updateMany(input),
        };
    }
  }

  private requireActive(
    delegate: CatalogAvailabilityDelegate,
    id: bigint,
    label: string,
  ): Promise<void> {
    return delegate.findFirst({ where: { id, deleted_at: null }, select: { id: true } })
      .then((record) => {
        if (record === null) throw new CatalogNotFoundError(`활성 ${label}이 없습니다.`);
      });
  }

  private async casUpdate(operation: Promise<{ count: number }>, message: string) {
    const updated = await operation;
    if (updated.count !== 1) throw new CatalogConflictError(message);
  }

  private selectionRange(required: boolean, min: number, max: number): void {
    if (
      !Number.isInteger(min) ||
      !Number.isInteger(max) ||
      min < 0 ||
      max < 1 ||
      min > max ||
      (required && min < 1) ||
      (!required && min !== 0)
    ) {
      throw new CatalogInputError('OptionGroup min/max/required 조합이 유효하지 않습니다.');
    }
  }

  private name(value: string, max: number): string {
    const normalized = value.trim();
    if (normalized.length === 0 || normalized.length > max) {
      throw new CatalogInputError(`이름은 1~${max}자여야 합니다.`);
    }
    return normalized;
  }

  private sortOrder(value: number): void {
    if (!Number.isInteger(value) || value < 0) throw new CatalogInputError('sortOrder는 0 이상의 정수여야 합니다.');
  }

  private money(value: bigint, name: string): void {
    if (value < 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new CatalogInputError(`${name}은 0~signed BIGINT여야 합니다.`);
    }
  }

  private id(value: bigint, name: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new CatalogInputError(`${name}은 양의 signed BIGINT여야 합니다.`);
    }
  }

  private isPrismaError(error: unknown, code: string): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
  }
}
