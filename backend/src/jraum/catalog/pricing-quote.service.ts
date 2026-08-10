import { Injectable } from '@nestjs/common';
import {
  CafeAccountType,
  PaymentMethod,
  Prisma,
  WeeklyFreeUsageType,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import { CatalogInputError, PricingUnavailableError } from './catalog.errors';
import {
  type AppliedPromotion,
  type PolicyCartLine,
  PromotionPolicy,
  type Weekday,
} from './promotion-policy';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const KOREA_UTC_OFFSET_MS = 9 * 60 * 60 * 1_000;
const WEEKDAYS_BY_INDEX: Weekday[] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

const activeMenuSelect = {
  id: true,
  name: true,
  category_id: true,
  base_price: true,
  category: { select: { name: true } },
  optionGroups: {
    where: { deleted_at: null, optionGroup: { deleted_at: null } },
    orderBy: [{ sort_order: 'asc' as const }, { id: 'asc' as const }],
    select: {
      optionGroup: {
        select: {
          id: true,
          name: true,
          min_select: true,
          max_select: true,
          options: {
            where: { deleted_at: null },
            orderBy: [{ sort_order: 'asc' as const }, { id: 'asc' as const }],
            select: {
              id: true,
              name: true,
              additional_price: true,
              is_default: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CafeMenuSelect;

type ActiveMenu = Prisma.CafeMenuGetPayload<{ select: typeof activeMenuSelect }>;

type PricingClient = PrismaService | Prisma.TransactionClient;

export interface PricingQuoteItemInput {
  clientLineId: string;
  menuId: bigint;
  quantity: number;
  optionIds: bigint[];
}

export interface PricingQuoteInput {
  paymentMethod: PaymentMethod;
  cafeAccountId?: bigint;
  items: PricingQuoteItemInput[];
}

export interface PricingOptionSnapshot {
  optionId: bigint;
  optionGroupId: bigint;
  optionGroupName: string;
  optionName: string;
  additionalPrice: bigint;
}

export interface PricingQuoteLine {
  clientLineId: string;
  menuId: bigint;
  menuName: string;
  categoryId: bigint;
  categoryName: string;
  baseUnitPrice: bigint;
  options: PricingOptionSnapshot[];
  unitPrice: bigint;
  quantity: number;
  grossAmount: bigint;
  discountAmount: bigint;
  netAmount: bigint;
}

export interface PricingQuote {
  quotedAt: Date;
  weekStart: Date;
  paymentMethod: PaymentMethod;
  cafeAccountId: bigint | null;
  lines: PricingQuoteLine[];
  subtotalAmount: bigint;
  discountAmount: bigint;
  totalAmount: bigint;
  appliedPromotions: AppliedPromotion[];
}

export interface SeoulBusinessTime {
  weekday: Weekday;
  weekStart: Date;
}

export function seoulBusinessTime(at: Date): SeoulBusinessTime {
  if (Number.isNaN(at.getTime())) throw new CatalogInputError('견적 시각이 유효하지 않습니다.');
  const local = new Date(at.getTime() + KOREA_UTC_OFFSET_MS);
  const weekdayIndex = local.getUTCDay();
  const weekStart = new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - weekdayIndex),
  );
  return { weekday: WEEKDAYS_BY_INDEX[weekdayIndex], weekStart };
}

@Injectable()
export class PricingQuoteService {
  private readonly promotionPolicy = new PromotionPolicy();

  constructor(private readonly prisma: PrismaService) {}

  quote(input: PricingQuoteInput, quotedAt = new Date()): Promise<PricingQuote> {
    return this.quoteWithClient(input, this.prisma, quotedAt);
  }

  quoteInTransaction(
    input: PricingQuoteInput,
    transaction: Prisma.TransactionClient,
    quotedAt = new Date(),
  ): Promise<PricingQuote> {
    return this.quoteWithClient(input, transaction, quotedAt);
  }

  private async quoteWithClient(
    input: PricingQuoteInput,
    client: PricingClient,
    quotedAt: Date,
  ): Promise<PricingQuote> {
    const items = this.validateInput(input);
    const businessTime = seoulBusinessTime(quotedAt);
    const accountType = await this.resolveAccount(client, input.paymentMethod, input.cafeAccountId);
    const menus = await this.loadMenus(client, items.map((item) => item.menuId));
    const lines = items.map((item) => this.priceLine(item, menus.get(item.menuId)));
    const promotions = await client.promotion.findMany({
      where: {
        deleted_at: null,
        starts_at: { lte: quotedAt },
        OR: [{ ends_at: null }, { ends_at: { gt: quotedAt } }],
      },
      orderBy: [{ priority: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        promotion_type: true,
        conditions: true,
        benefit: true,
        priority: true,
      },
    });
    const weeklyFreeAvailable = await this.weeklyFreeAvailable(
      client,
      input.paymentMethod,
      input.cafeAccountId,
      businessTime.weekStart,
    );
    const evaluation = this.promotionPolicy.evaluate(
      promotions,
      lines.map<PolicyCartLine>((line) => ({
        lineId: line.clientLineId,
        menuId: line.menuId,
        categoryId: line.categoryId,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        grossAmount: line.grossAmount,
      })),
      {
        paymentMethod: input.paymentMethod,
        accountType,
        weekday: businessTime.weekday,
        weeklyFreeAvailable,
      },
    );
    const pricedLines = lines.map((line) => {
      const discountAmount = evaluation.lineDiscounts.get(line.clientLineId) ?? 0n;
      return { ...line, discountAmount, netAmount: line.grossAmount - discountAmount };
    });
    this.assertTotals(pricedLines, evaluation.subtotal, evaluation.discountAmount, evaluation.totalAmount);
    return {
      quotedAt,
      weekStart: businessTime.weekStart,
      paymentMethod: input.paymentMethod,
      cafeAccountId: input.cafeAccountId ?? null,
      lines: pricedLines,
      subtotalAmount: evaluation.subtotal,
      discountAmount: evaluation.discountAmount,
      totalAmount: evaluation.totalAmount,
      appliedPromotions: evaluation.appliedPromotions,
    };
  }

  private validateInput(input: PricingQuoteInput): PricingQuoteItemInput[] {
    if (input.paymentMethod !== PaymentMethod.POINT && input.paymentMethod !== PaymentMethod.CASH) {
      throw new CatalogInputError('지원하지 않는 결제 수단입니다.');
    }
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) {
      throw new CatalogInputError('견적 품목은 1~100개여야 합니다.');
    }
    const lineIds = new Set<string>();
    for (const item of input.items) {
      const clientLineId = item.clientLineId.trim();
      if (clientLineId.length < 1 || clientLineId.length > 100 || lineIds.has(clientLineId)) {
        throw new CatalogInputError('clientLineId는 1~100자이며 중복될 수 없습니다.');
      }
      lineIds.add(clientLineId);
      this.id(item.menuId, 'menuId');
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        throw new CatalogInputError('quantity는 1~99 정수여야 합니다.');
      }
      if (!Array.isArray(item.optionIds) || item.optionIds.length > 100) {
        throw new CatalogInputError('optionIds는 최대 100개여야 합니다.');
      }
      const optionKeys = new Set<string>();
      for (const optionId of item.optionIds) {
        this.id(optionId, 'optionId');
        const key = optionId.toString(10);
        if (optionKeys.has(key)) throw new CatalogInputError('같은 line의 optionId가 중복되었습니다.');
        optionKeys.add(key);
      }
    }
    return input.items.map((item) => ({ ...item, clientLineId: item.clientLineId.trim() }));
  }

  private async resolveAccount(
    client: PricingClient,
    paymentMethod: PaymentMethod,
    cafeAccountId: bigint | undefined,
  ): Promise<CafeAccountType | undefined> {
    if (paymentMethod === PaymentMethod.CASH) {
      if (cafeAccountId !== undefined) {
        throw new CatalogInputError('CASH 견적에는 CafeAccount ID를 지정할 수 없습니다.');
      }
      return undefined;
    }
    if (cafeAccountId === undefined) {
      throw new CatalogInputError('POINT 견적에는 CafeAccount ID가 필요합니다.');
    }
    this.id(cafeAccountId, 'cafeAccountId');
    const account = await client.cafeAccount.findFirst({
      where: { id: cafeAccountId, deleted_at: null },
      select: { account_type: true },
    });
    if (account === null) throw new PricingUnavailableError('활성 CafeAccount가 없습니다.');
    return account.account_type;
  }

  private async loadMenus(
    client: PricingClient,
    menuIds: bigint[],
  ): Promise<Map<bigint, ActiveMenu>> {
    const uniqueIds = [...new Map(menuIds.map((id) => [id.toString(10), id])).values()];
    const records = await client.cafeMenu.findMany({
      where: { id: { in: uniqueIds }, deleted_at: null, category: { deleted_at: null } },
      select: activeMenuSelect,
    });
    if (records.length !== uniqueIds.length) {
      throw new PricingUnavailableError('선택한 활성 메뉴를 모두 찾을 수 없습니다.');
    }
    return new Map(records.map((record) => [record.id, record]));
  }

  private priceLine(item: PricingQuoteItemInput, menu: ActiveMenu | undefined): Omit<PricingQuoteLine, 'discountAmount' | 'netAmount'> {
    if (menu === undefined) throw new PricingUnavailableError('활성 메뉴가 없습니다.');
    this.money(menu.base_price, '메뉴 기본 가격');
    const selected = new Set(item.optionIds.map((id) => id.toString(10)));
    const consumed = new Set<string>();
    const options: PricingOptionSnapshot[] = [];
    const groupIds = new Set<string>();
    let optionTotal = 0n;
    for (const link of menu.optionGroups) {
      const group = link.optionGroup;
      const groupKey = group.id.toString(10);
      if (groupIds.has(groupKey)) {
        throw new PricingUnavailableError('메뉴의 활성 OptionGroup 연결이 중복되었습니다.');
      }
      groupIds.add(groupKey);
      const groupOptions = group.options.filter((option) => selected.has(option.id.toString(10)));
      if (groupOptions.length < group.min_select || groupOptions.length > group.max_select) {
        throw new CatalogInputError(`OptionGroup ${group.id.toString(10)} 선택 수가 범위를 벗어났습니다.`);
      }
      for (const option of groupOptions) {
        const key = option.id.toString(10);
        consumed.add(key);
        this.money(option.additional_price, '옵션 추가 가격');
        optionTotal = this.add(optionTotal, option.additional_price, '옵션 합계');
        options.push({
          optionId: option.id,
          optionGroupId: group.id,
          optionGroupName: group.name,
          optionName: option.name,
          additionalPrice: option.additional_price,
        });
      }
    }
    if (consumed.size !== selected.size) {
      throw new CatalogInputError('메뉴에 연결되지 않은 옵션 또는 비활성 옵션이 포함되었습니다.');
    }
    const unitPrice = this.add(menu.base_price, optionTotal, '단가');
    const grossAmount = this.multiply(unitPrice, BigInt(item.quantity), 'line 합계');
    return {
      clientLineId: item.clientLineId,
      menuId: menu.id,
      menuName: menu.name,
      categoryId: menu.category_id,
      categoryName: menu.category.name,
      baseUnitPrice: menu.base_price,
      options,
      unitPrice,
      quantity: item.quantity,
      grossAmount,
    };
  }

  private async weeklyFreeAvailable(
    client: PricingClient,
    paymentMethod: PaymentMethod,
    cafeAccountId: bigint | undefined,
    weekStart: Date,
  ): Promise<boolean> {
    const setting = await client.cafeSetting.findFirst({
      where: { key: 'weekly_free_week_start', deleted_at: null },
      select: { value: true },
    });
    if (setting !== null && setting.value !== 'SUNDAY') {
      throw new PricingUnavailableError('weekly_free_week_start 설정은 SUNDAY여야 합니다.');
    }
    if (paymentMethod !== PaymentMethod.POINT || cafeAccountId === undefined) return false;
    const applied = await client.weeklyFreeUsage.findFirst({
      where: {
        cafe_account_id: cafeAccountId,
        week_start: weekStart,
        usage_type: WeeklyFreeUsageType.APPLIED,
        deleted_at: null,
        reversedBy: { none: { usage_type: WeeklyFreeUsageType.REVERSED, deleted_at: null } },
      },
      select: { id: true },
    });
    return applied === null;
  }

  private assertTotals(
    lines: PricingQuoteLine[],
    subtotal: bigint,
    discount: bigint,
    total: bigint,
  ): void {
    const lineSubtotal = lines.reduce((sum, line) => sum + line.grossAmount, 0n);
    const lineDiscount = lines.reduce((sum, line) => sum + line.discountAmount, 0n);
    const lineTotal = lines.reduce((sum, line) => sum + line.netAmount, 0n);
    if (
      lineSubtotal !== subtotal ||
      lineDiscount !== discount ||
      lineTotal !== total ||
      discount < 0n ||
      total < 0n ||
      subtotal !== discount + total
    ) {
      throw new PricingUnavailableError('견적 line·cart 합계 불변식이 깨졌습니다.');
    }
  }

  private add(left: bigint, right: bigint, label: string): bigint {
    const result = left + right;
    if (result > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PricingUnavailableError(`${label}가 signed BIGINT를 초과합니다.`);
    }
    return result;
  }

  private multiply(left: bigint, right: bigint, label: string): bigint {
    if (left !== 0n && right > MYSQL_SIGNED_BIGINT_MAX / left) {
      throw new PricingUnavailableError(`${label}가 signed BIGINT를 초과합니다.`);
    }
    return left * right;
  }

  private money(value: bigint, label: string): void {
    if (value < 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PricingUnavailableError(`${label}이 유효하지 않습니다.`);
    }
  }

  private id(value: bigint, label: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new CatalogInputError(`${label}가 양의 signed BIGINT가 아닙니다.`);
    }
  }
}
