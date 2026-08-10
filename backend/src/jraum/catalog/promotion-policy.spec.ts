import { CafeAccountType, PaymentMethod } from '@prisma/client';

import { PromotionConfigurationError } from './catalog.errors';
import { PromotionPolicy, type PolicyCartLine, type PromotionRecord } from './promotion-policy';

function line(overrides: Partial<PolicyCartLine> = {}): PolicyCartLine {
  return {
    lineId: 'line-1',
    menuId: 11n,
    categoryId: 21n,
    unitPrice: 4_000n,
    quantity: 2,
    grossAmount: 8_000n,
    ...overrides,
  };
}

function promotion(overrides: Partial<PromotionRecord> = {}): PromotionRecord {
  return {
    id: 31n,
    name: '주일 할인',
    promotion_type: 'FIXED_AMOUNT',
    conditions: { schema_version: 1, combinability: 'STACKABLE' },
    benefit: { schema_version: 1, discount_amount: '1000' },
    priority: 10,
    ...overrides,
  };
}

const CONTEXT = {
  paymentMethod: PaymentMethod.POINT,
  accountType: CafeAccountType.USER,
  weekday: 'SUNDAY' as const,
  weeklyFreeAvailable: true,
};

describe('PromotionPolicy', () => {
  it('정액 할인을 대상 line 잔액 비율로 배분하고 합계를 보존한다', () => {
    const result = new PromotionPolicy().evaluate(
      [promotion({ benefit: { schema_version: 1, discount_amount: '3000' } })],
      [
        line(),
        line({
          lineId: 'line-2',
          menuId: 12n,
          unitPrice: 2_000n,
          quantity: 1,
          grossAmount: 2_000n,
        }),
      ],
      CONTEXT,
    );

    expect(result).toMatchObject({
      subtotal: 10_000n,
      discountAmount: 3_000n,
      totalAmount: 7_000n,
    });
    expect(result.lineDiscounts).toEqual(
      new Map([
        ['line-1', 2_400n],
        ['line-2', 600n],
      ]),
    );
  });

  it('정률 할인은 basis point 정수 계산·상한·메뉴 대상을 적용한다', () => {
    const result = new PromotionPolicy().evaluate(
      [
        promotion({
          promotion_type: 'PERCENTAGE',
          conditions: {
            schema_version: 1,
            combinability: 'STACKABLE',
            menu_ids: ['11'],
          },
          benefit: {
            schema_version: 1,
            rate_bps: 2_500,
            maximum_discount_amount: '1500',
          },
        }),
      ],
      [line(), line({ lineId: 'line-2', menuId: 12n })],
      CONTEXT,
    );

    expect(result.discountAmount).toBe(1_500n);
    expect(result.lineDiscounts.get('line-1')).toBe(1_500n);
    expect(result.lineDiscounts.get('line-2')).toBe(0n);
  });

  it('EXCLUSIVE 후보는 priority DESC·ID ASC 첫 하나만 적용한다', () => {
    const result = new PromotionPolicy().evaluate(
      [
        promotion({ id: 33n, priority: 20, conditions: { schema_version: 1, combinability: 'EXCLUSIVE' } }),
        promotion({ id: 32n, priority: 20, conditions: { schema_version: 1, combinability: 'EXCLUSIVE' }, benefit: { schema_version: 1, discount_amount: '2000' } }),
        promotion({ id: 31n, priority: 100 }),
      ],
      [line()],
      CONTEXT,
    );

    expect(result.appliedPromotions).toHaveLength(1);
    expect(result.appliedPromotions[0].promotionId).toBe(32n);
    expect(result.discountAmount).toBe(2_000n);
  });

  it('STACKABLE 할인은 남은 line 금액에 순차 적용하고 subtotal을 넘지 않는다', () => {
    const result = new PromotionPolicy().evaluate(
      [
        promotion({ id: 31n, priority: 20, benefit: { schema_version: 1, discount_amount: '7000' } }),
        promotion({ id: 32n, priority: 10, benefit: { schema_version: 1, discount_amount: '7000' } }),
      ],
      [line({ quantity: 1, grossAmount: 4_000n })],
      CONTEXT,
    );

    expect(result.discountAmount).toBe(4_000n);
    expect(result.totalAmount).toBe(0n);
    expect(result.appliedPromotions).toHaveLength(1);
  });

  it('주간 무료는 포인트 계정의 가장 높은 단가 한 잔만 할인한다', () => {
    const weekly = promotion({
      promotion_type: 'WEEKLY_FREE',
      benefit: { schema_version: 1, quantity: 1 },
    });
    const lines = [
      line({ lineId: 'first', unitPrice: 3_000n, quantity: 2, grossAmount: 6_000n }),
      line({ lineId: 'best', menuId: 12n, unitPrice: 5_000n, quantity: 2, grossAmount: 10_000n }),
    ];

    const result = new PromotionPolicy().evaluate([weekly], lines, CONTEXT);
    expect(result.discountAmount).toBe(5_000n);
    expect(result.lineDiscounts.get('best')).toBe(5_000n);
    expect(
      new PromotionPolicy().evaluate([weekly], lines, {
        ...CONTEXT,
        paymentMethod: PaymentMethod.CASH,
        accountType: undefined,
      }).discountAmount,
    ).toBe(0n);
    expect(
      new PromotionPolicy().evaluate([weekly], lines, {
        ...CONTEXT,
        weeklyFreeAvailable: false,
      }).discountAmount,
    ).toBe(0n);
  });

  it('요일·최소 금액·계정·카테고리 조건을 모두 검사한다', () => {
    const conditional = promotion({
      conditions: {
        schema_version: 1,
        combinability: 'STACKABLE',
        days_of_week: ['SUNDAY'],
        minimum_subtotal: '8000',
        account_types: ['TEAM'],
        category_ids: ['21'],
      },
    });
    const policy = new PromotionPolicy();

    expect(policy.evaluate([conditional], [line()], CONTEXT).discountAmount).toBe(0n);
    expect(
      policy.evaluate([conditional], [line()], {
        ...CONTEXT,
        accountType: CafeAccountType.TEAM,
      }).discountAmount,
    ).toBe(1_000n);
  });

  it('알 수 없는 JSON key·버전·유형·중복 대상 ID를 fail-closed 거부한다', () => {
    const policy = new PromotionPolicy();
    for (const invalid of [
      promotion({ conditions: { schema_version: 2, combinability: 'STACKABLE' } }),
      promotion({ conditions: { schema_version: 1, combinability: 'STACKABLE', unknown: true } }),
      promotion({ promotion_type: 'BOGO' }),
      promotion({ conditions: { schema_version: 1, combinability: 'STACKABLE', menu_ids: ['11', '11'] } }),
      promotion({ benefit: { schema_version: 1, discount_amount: '0' } }),
    ]) {
      expect(() => policy.evaluate([invalid], [line()], CONTEXT)).toThrow(
        PromotionConfigurationError,
      );
    }
  });

  it('cart line ID·금액 불변식과 signed BIGINT 합계를 검사한다', () => {
    const policy = new PromotionPolicy();
    expect(() => policy.evaluate([], [line(), line()], CONTEXT)).toThrow(
      PromotionConfigurationError,
    );
    expect(() =>
      policy.evaluate([], [line({ grossAmount: 7_999n })], CONTEXT),
    ).toThrow(PromotionConfigurationError);
    expect(() =>
      policy.evaluate(
        [],
        [line({ unitPrice: 9_223_372_036_854_775_807n, quantity: 2, grossAmount: 18_446_744_073_709_551_614n })],
        CONTEXT,
      ),
    ).toThrow(PromotionConfigurationError);
  });
});
