import { CafeAccountType, PaymentMethod } from '@prisma/client';
import { z } from 'zod';

import { PromotionConfigurationError } from './catalog.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export const PROMOTION_TYPES = ['FIXED_AMOUNT', 'PERCENTAGE', 'WEEKLY_FREE'] as const;
export type PromotionType = (typeof PROMOTION_TYPES)[number];

export const WEEKDAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type PromotionCombinability = 'EXCLUSIVE' | 'STACKABLE';

const decimalStringSchema = z.string().regex(/^(0|[1-9][0-9]*)$/);
const positiveDecimalStringSchema = z.string().regex(/^[1-9][0-9]*$/);
const idListSchema = z.array(positiveDecimalStringSchema).min(1).max(500);

const conditionsSchema = z
  .object({
    schema_version: z.literal(1),
    combinability: z.enum(['EXCLUSIVE', 'STACKABLE']),
    days_of_week: z.array(z.enum(WEEKDAYS)).min(1).max(7).optional(),
    minimum_subtotal: decimalStringSchema.optional(),
    account_types: z.array(z.nativeEnum(CafeAccountType)).min(1).max(2).optional(),
    menu_ids: idListSchema.optional(),
    category_ids: idListSchema.optional(),
  })
  .strict();

const fixedBenefitSchema = z
  .object({ schema_version: z.literal(1), discount_amount: positiveDecimalStringSchema })
  .strict();
const percentageBenefitSchema = z
  .object({
    schema_version: z.literal(1),
    rate_bps: z.number().int().min(1).max(10_000),
    maximum_discount_amount: positiveDecimalStringSchema.optional(),
  })
  .strict();
const weeklyFreeBenefitSchema = z
  .object({ schema_version: z.literal(1), quantity: z.literal(1) })
  .strict();

export interface PromotionRecord {
  id: bigint;
  name: string;
  promotion_type: string;
  conditions: unknown;
  benefit: unknown;
  priority: number;
}

export interface PolicyCartLine {
  lineId: string;
  menuId: bigint;
  categoryId: bigint;
  unitPrice: bigint;
  quantity: number;
  grossAmount: bigint;
}

export interface PromotionEvaluationContext {
  paymentMethod: PaymentMethod;
  accountType?: CafeAccountType;
  weekday: Weekday;
  weeklyFreeAvailable: boolean;
}

export interface PromotionLineDiscount {
  lineId: string;
  amount: bigint;
}

export interface AppliedPromotion {
  promotionId: bigint;
  promotionName: string;
  promotionType: PromotionType;
  amount: bigint;
  lineDiscounts: PromotionLineDiscount[];
  conditionSummary: {
    combinability: PromotionCombinability;
    priority: number;
  };
}

export interface PromotionEvaluationResult {
  subtotal: bigint;
  discountAmount: bigint;
  totalAmount: bigint;
  lineDiscounts: Map<string, bigint>;
  appliedPromotions: AppliedPromotion[];
}

interface ParsedConditions {
  combinability: PromotionCombinability;
  daysOfWeek?: Set<Weekday>;
  minimumSubtotal?: bigint;
  accountTypes?: Set<CafeAccountType>;
  menuIds?: Set<bigint>;
  categoryIds?: Set<bigint>;
}

type ParsedBenefit =
  | { type: 'FIXED_AMOUNT'; discountAmount: bigint }
  | { type: 'PERCENTAGE'; rateBps: bigint; maximumDiscountAmount?: bigint }
  | { type: 'WEEKLY_FREE' };

interface ParsedPromotion {
  id: bigint;
  name: string;
  promotionType: PromotionType;
  priority: number;
  conditions: ParsedConditions;
  benefit: ParsedBenefit;
}

export class PromotionPolicy {
  evaluate(
    records: PromotionRecord[],
    lines: PolicyCartLine[],
    context: PromotionEvaluationContext,
  ): PromotionEvaluationResult {
    this.validateLines(lines);
    const subtotal = lines.reduce((sum, line) => sum + line.grossAmount, 0n);
    if (subtotal > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PromotionConfigurationError('장바구니 subtotal이 signed BIGINT를 초과합니다.');
    }
    const parsed = records.map((record) => this.parse(record));
    parsed.sort((left, right) => right.priority - left.priority || this.compareId(left.id, right.id));
    const candidates = parsed.filter((promotion) =>
      this.isEligible(promotion, lines, subtotal, context),
    );
    const exclusive = candidates.find(
      (promotion) => promotion.conditions.combinability === 'EXCLUSIVE',
    );
    const selected = exclusive === undefined
      ? candidates.filter(
          (promotion) => promotion.conditions.combinability === 'STACKABLE',
        )
      : [exclusive];

    const remaining = new Map(lines.map((line) => [line.lineId, line.grossAmount]));
    const lineDiscounts = new Map(lines.map((line) => [line.lineId, 0n]));
    const appliedPromotions: AppliedPromotion[] = [];
    for (const promotion of selected) {
      const eligibleLines = this.targetLines(promotion.conditions, lines).filter(
        (line) => (remaining.get(line.lineId) ?? 0n) > 0n,
      );
      const allocations = this.calculateAllocations(
        promotion,
        eligibleLines,
        remaining,
        context,
      );
      const amount = allocations.reduce((sum, allocation) => sum + allocation.amount, 0n);
      if (amount === 0n) continue;
      for (const allocation of allocations) {
        remaining.set(
          allocation.lineId,
          (remaining.get(allocation.lineId) ?? 0n) - allocation.amount,
        );
        lineDiscounts.set(
          allocation.lineId,
          (lineDiscounts.get(allocation.lineId) ?? 0n) + allocation.amount,
        );
      }
      appliedPromotions.push({
        promotionId: promotion.id,
        promotionName: promotion.name,
        promotionType: promotion.promotionType,
        amount,
        lineDiscounts: allocations,
        conditionSummary: {
          combinability: promotion.conditions.combinability,
          priority: promotion.priority,
        },
      });
    }
    const discountAmount = [...lineDiscounts.values()].reduce(
      (sum, amount) => sum + amount,
      0n,
    );
    return {
      subtotal,
      discountAmount,
      totalAmount: subtotal - discountAmount,
      lineDiscounts,
      appliedPromotions,
    };
  }

  parse(record: PromotionRecord): ParsedPromotion {
    if (record.id <= 0n || record.id > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PromotionConfigurationError('Promotion ID가 유효하지 않습니다.');
    }
    const name = record.name.trim();
    if (name.length === 0 || name.length > 150) {
      throw new PromotionConfigurationError('Promotion 이름이 유효하지 않습니다.');
    }
    if (!PROMOTION_TYPES.includes(record.promotion_type as PromotionType)) {
      throw new PromotionConfigurationError('지원하지 않는 promotion_type입니다.');
    }
    const promotionType = record.promotion_type as PromotionType;
    const conditionsResult = conditionsSchema.safeParse(record.conditions);
    if (!conditionsResult.success) {
      throw new PromotionConfigurationError('Promotion conditions v1 계약이 유효하지 않습니다.');
    }
    const raw = conditionsResult.data;
    const conditions: ParsedConditions = {
      combinability: raw.combinability,
      daysOfWeek: raw.days_of_week === undefined ? undefined : new Set(raw.days_of_week),
      minimumSubtotal:
        raw.minimum_subtotal === undefined
          ? undefined
          : this.parseBigInt(raw.minimum_subtotal, true),
      accountTypes:
        raw.account_types === undefined ? undefined : new Set(raw.account_types),
      menuIds: this.parseIdSet(raw.menu_ids),
      categoryIds: this.parseIdSet(raw.category_ids),
    };
    let benefit: ParsedBenefit;
    if (promotionType === 'FIXED_AMOUNT') {
      const result = fixedBenefitSchema.safeParse(record.benefit);
      if (!result.success) {
        throw new PromotionConfigurationError('FIXED_AMOUNT benefit 계약이 유효하지 않습니다.');
      }
      benefit = {
        type: promotionType,
        discountAmount: this.parseBigInt(result.data.discount_amount, false),
      };
    } else if (promotionType === 'PERCENTAGE') {
      const result = percentageBenefitSchema.safeParse(record.benefit);
      if (!result.success) {
        throw new PromotionConfigurationError('PERCENTAGE benefit 계약이 유효하지 않습니다.');
      }
      benefit = {
        type: promotionType,
        rateBps: BigInt(result.data.rate_bps),
        maximumDiscountAmount:
          result.data.maximum_discount_amount === undefined
            ? undefined
            : this.parseBigInt(result.data.maximum_discount_amount, false),
      };
    } else {
      const result = weeklyFreeBenefitSchema.safeParse(record.benefit);
      if (!result.success) {
        throw new PromotionConfigurationError('WEEKLY_FREE benefit 계약이 유효하지 않습니다.');
      }
      benefit = { type: promotionType };
    }
    return {
      id: record.id,
      name,
      promotionType,
      priority: record.priority,
      conditions,
      benefit,
    };
  }

  private isEligible(
    promotion: ParsedPromotion,
    lines: PolicyCartLine[],
    subtotal: bigint,
    context: PromotionEvaluationContext,
  ): boolean {
    const conditions = promotion.conditions;
    if (conditions.daysOfWeek !== undefined && !conditions.daysOfWeek.has(context.weekday)) {
      return false;
    }
    if (conditions.minimumSubtotal !== undefined && subtotal < conditions.minimumSubtotal) {
      return false;
    }
    if (
      conditions.accountTypes !== undefined &&
      (context.accountType === undefined || !conditions.accountTypes.has(context.accountType))
    ) {
      return false;
    }
    if (this.targetLines(conditions, lines).length === 0) return false;
    return (
      promotion.promotionType !== 'WEEKLY_FREE' ||
      (context.paymentMethod === PaymentMethod.POINT &&
        context.accountType !== undefined &&
        context.weeklyFreeAvailable)
    );
  }

  private targetLines(conditions: ParsedConditions, lines: PolicyCartLine[]) {
    return lines.filter((line) => {
      const menuMatches = conditions.menuIds?.has(line.menuId) ?? false;
      const categoryMatches = conditions.categoryIds?.has(line.categoryId) ?? false;
      if (conditions.menuIds === undefined && conditions.categoryIds === undefined) return true;
      return menuMatches || categoryMatches;
    });
  }

  private calculateAllocations(
    promotion: ParsedPromotion,
    lines: PolicyCartLine[],
    remaining: Map<string, bigint>,
    context: PromotionEvaluationContext,
  ): PromotionLineDiscount[] {
    if (lines.length === 0) return [];
    if (promotion.benefit.type === 'WEEKLY_FREE') {
      if (!context.weeklyFreeAvailable) return [];
      const selected = lines.reduce((best, line) =>
        line.unitPrice > best.unitPrice ? line : best,
      );
      const available = remaining.get(selected.lineId) ?? 0n;
      return [{ lineId: selected.lineId, amount: this.min(selected.unitPrice, available) }];
    }
    const eligibleTotal = lines.reduce(
      (sum, line) => sum + (remaining.get(line.lineId) ?? 0n),
      0n,
    );
    if (eligibleTotal === 0n) return [];
    let amount: bigint;
    if (promotion.benefit.type === 'FIXED_AMOUNT') {
      amount = this.min(promotion.benefit.discountAmount, eligibleTotal);
    } else {
      amount = (eligibleTotal * promotion.benefit.rateBps) / 10_000n;
      if (promotion.benefit.maximumDiscountAmount !== undefined) {
        amount = this.min(amount, promotion.benefit.maximumDiscountAmount);
      }
      amount = this.min(amount, eligibleTotal);
    }
    return this.allocate(amount, lines, remaining, eligibleTotal);
  }

  private allocate(
    amount: bigint,
    lines: PolicyCartLine[],
    remaining: Map<string, bigint>,
    eligibleTotal: bigint,
  ): PromotionLineDiscount[] {
    if (amount === 0n) return [];
    let allocated = 0n;
    return lines.map((line, index) => {
      const available = remaining.get(line.lineId) ?? 0n;
      const lineAmount = index === lines.length - 1
        ? amount - allocated
        : (amount * available) / eligibleTotal;
      allocated += lineAmount;
      return { lineId: line.lineId, amount: lineAmount };
    });
  }

  private parseIdSet(values: string[] | undefined): Set<bigint> | undefined {
    if (values === undefined) return undefined;
    const parsed = values.map((value) => this.parseBigInt(value, false));
    if (new Set(parsed.map((value) => value.toString(10))).size !== parsed.length) {
      throw new PromotionConfigurationError('Promotion 대상 ID가 중복되었습니다.');
    }
    return new Set(parsed);
  }

  private parseBigInt(value: string, allowZero: boolean): bigint {
    const parsed = BigInt(value);
    if (parsed > MYSQL_SIGNED_BIGINT_MAX || (!allowZero && parsed === 0n)) {
      throw new PromotionConfigurationError('Promotion BIGINT 값이 범위를 벗어났습니다.');
    }
    return parsed;
  }

  private validateLines(lines: PolicyCartLine[]): void {
    const lineIds = new Set<string>();
    for (const line of lines) {
      if (lineIds.has(line.lineId)) {
        throw new PromotionConfigurationError('cart line ID가 중복되었습니다.');
      }
      lineIds.add(line.lineId);
      if (
        line.menuId <= 0n ||
        line.categoryId <= 0n ||
        line.unitPrice < 0n ||
        line.quantity < 1 ||
        !Number.isInteger(line.quantity) ||
        line.grossAmount !== line.unitPrice * BigInt(line.quantity)
      ) {
        throw new PromotionConfigurationError('cart line 금액 불변식이 유효하지 않습니다.');
      }
    }
  }

  private compareId(left: bigint, right: bigint): number {
    return left < right ? -1 : left > right ? 1 : 0;
  }

  private min(left: bigint, right: bigint): bigint {
    return left < right ? left : right;
  }
}
