import { CafeAccountType, PaymentMethod, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { CatalogInputError, PricingUnavailableError } from './catalog.errors';
import { PricingQuoteService, seoulBusinessTime } from './pricing-quote.service';

const QUOTED_AT = new Date('2026-08-04T03:00:00.000Z');

function menu(overrides: Record<string, unknown> = {}) {
  return {
    id: 31n,
    name: '아메리카노',
    category_id: 21n,
    base_price: 4_000n,
    category: { name: '커피' },
    optionGroups: [
      {
        optionGroup: {
          id: 41n,
          name: '샷',
          min_select: 0,
          max_select: 1,
          options: [
            {
              id: 51n,
              name: '샷 추가',
              additional_price: 500n,
              is_default: false,
            },
          ],
        },
      },
    ],
    ...overrides,
  };
}

function fixedPromotion() {
  return {
    id: 71n,
    name: '천 원 할인',
    promotion_type: 'FIXED_AMOUNT',
    conditions: { schema_version: 1, combinability: 'STACKABLE' },
    benefit: { schema_version: 1, discount_amount: '1000' },
    priority: 10,
  };
}

function weeklyPromotion() {
  return {
    id: 72n,
    name: '주간 무료 한 잔',
    promotion_type: 'WEEKLY_FREE',
    conditions: {
      schema_version: 1,
      combinability: 'EXCLUSIVE',
      account_types: [CafeAccountType.USER],
    },
    benefit: { schema_version: 1, quantity: 1 },
    priority: 100,
  };
}

function harness() {
  const prisma = {
    cafeAccount: {
      findFirst: jest.fn().mockResolvedValue({ account_type: CafeAccountType.USER }),
    },
    cafeMenu: { findMany: jest.fn().mockResolvedValue([menu()]) },
    promotion: { findMany: jest.fn().mockResolvedValue([fixedPromotion()]) },
    cafeSetting: { findFirst: jest.fn().mockResolvedValue(null) },
    weeklyFreeUsage: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  return {
    prisma,
    service: new PricingQuoteService(prisma as unknown as PrismaService),
  };
}

describe('PricingQuoteService', () => {
  it('외부 transaction client의 카탈로그·Promotion·주간 이력만 조회한다', async () => {
    const original = harness();
    const transactional = harness();

    await expect(
      original.service.quoteInTransaction(
        {
          paymentMethod: PaymentMethod.CASH,
          items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [] }],
        },
        transactional.prisma as unknown as Prisma.TransactionClient,
        QUOTED_AT,
      ),
    ).resolves.toEqual(expect.objectContaining({ subtotalAmount: 4_000n }));
    expect(original.prisma.cafeMenu.findMany).not.toHaveBeenCalled();
    expect(transactional.prisma.cafeMenu.findMany).toHaveBeenCalledTimes(1);
    expect(transactional.prisma.promotion.findMany).toHaveBeenCalledTimes(1);
  });

  it('서버 메뉴·옵션 가격만으로 line과 cart 합계를 계산한다', async () => {
    const { service, prisma } = harness();

    const quote = await service.quote(
      {
        paymentMethod: PaymentMethod.CASH,
        items: [{ clientLineId: ' line-1 ', menuId: 31n, quantity: 2, optionIds: [51n] }],
      },
      QUOTED_AT,
    );

    expect(quote).toMatchObject({
      quotedAt: QUOTED_AT,
      weekStart: new Date('2026-08-02T00:00:00.000Z'),
      paymentMethod: PaymentMethod.CASH,
      cafeAccountId: null,
      subtotalAmount: 9_000n,
      discountAmount: 1_000n,
      totalAmount: 8_000n,
    });
    expect(quote.lines).toEqual([
      {
        clientLineId: 'line-1',
        menuId: 31n,
        menuName: '아메리카노',
        categoryId: 21n,
        categoryName: '커피',
        baseUnitPrice: 4_000n,
        options: [
          {
            optionId: 51n,
            optionGroupId: 41n,
            optionGroupName: '샷',
            optionName: '샷 추가',
            additionalPrice: 500n,
          },
        ],
        unitPrice: 4_500n,
        quantity: 2,
        grossAmount: 9_000n,
        discountAmount: 1_000n,
        netAmount: 8_000n,
      },
    ]);
    expect(prisma.cafeMenu.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: null, category: { deleted_at: null } }),
      }),
    );
    expect(prisma.weeklyFreeUsage.findFirst).not.toHaveBeenCalled();
  });

  it('POINT의 주간 무료는 가장 높은 단가 한 잔을 선택한다', async () => {
    const { service, prisma } = harness();
    prisma.cafeMenu.findMany.mockResolvedValueOnce([
      menu({ optionGroups: [] }),
      menu({
        id: 32n,
        name: '카페라떼',
        base_price: 5_000n,
        optionGroups: [],
      }),
    ]);
    prisma.promotion.findMany.mockResolvedValueOnce([weeklyPromotion()]);

    const quote = await service.quote(
      {
        paymentMethod: PaymentMethod.POINT,
        cafeAccountId: 61n,
        items: [
          { clientLineId: 'coffee', menuId: 31n, quantity: 2, optionIds: [] },
          { clientLineId: 'latte', menuId: 32n, quantity: 1, optionIds: [] },
        ],
      },
      QUOTED_AT,
    );

    expect(quote.subtotalAmount).toBe(13_000n);
    expect(quote.discountAmount).toBe(5_000n);
    expect(quote.lines.map((line) => line.discountAmount)).toEqual([0n, 5_000n]);
    expect(prisma.weeklyFreeUsage.findFirst).toHaveBeenCalledWith({
      where: {
        cafe_account_id: 61n,
        week_start: new Date('2026-08-02T00:00:00.000Z'),
        usage_type: 'APPLIED',
        deleted_at: null,
        reversedBy: { none: { usage_type: 'REVERSED', deleted_at: null } },
      },
      select: { id: true },
    });
  });

  it('미보정 APPLIED 이력이 있으면 주간 무료를 적용하지 않는다', async () => {
    const { service, prisma } = harness();
    prisma.promotion.findMany.mockResolvedValueOnce([weeklyPromotion()]);
    prisma.weeklyFreeUsage.findFirst.mockResolvedValueOnce({ id: 81n });

    const quote = await service.quote(
      {
        paymentMethod: PaymentMethod.POINT,
        cafeAccountId: 61n,
        items: [{ clientLineId: 'coffee', menuId: 31n, quantity: 1, optionIds: [] }],
      },
      QUOTED_AT,
    );

    expect(quote.discountAmount).toBe(0n);
    expect(quote.appliedPromotions).toEqual([]);
  });

  it('Asia/Seoul 일요일 00:00을 새 주차로 계산한다', () => {
    expect(seoulBusinessTime(new Date('2026-08-08T14:59:59.999Z'))).toEqual({
      weekday: 'SATURDAY',
      weekStart: new Date('2026-08-02T00:00:00.000Z'),
    });
    expect(seoulBusinessTime(new Date('2026-08-08T15:00:00.000Z'))).toEqual({
      weekday: 'SUNDAY',
      weekStart: new Date('2026-08-09T00:00:00.000Z'),
    });
  });

  it('옵션 그룹별 min/max를 서버 데이터로 다시 검사한다', async () => {
    const { service, prisma } = harness();
    prisma.cafeMenu.findMany.mockResolvedValueOnce([
      menu({
        optionGroups: [
          {
            optionGroup: {
              id: 41n,
              name: '온도',
              min_select: 1,
              max_select: 1,
              options: [],
            },
          },
        ],
      }),
    ]);

    await expect(
      service.quote(
        {
          paymentMethod: PaymentMethod.CASH,
          items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [] }],
        },
        QUOTED_AT,
      ),
    ).rejects.toBeInstanceOf(CatalogInputError);
    expect(prisma.promotion.findMany).not.toHaveBeenCalled();
  });

  it('메뉴에 연결되지 않은 옵션과 비활성 옵션 ID를 거부한다', async () => {
    const { service } = harness();

    await expect(
      service.quote(
        {
          paymentMethod: PaymentMethod.CASH,
          items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [999n] }],
        },
        QUOTED_AT,
      ),
    ).rejects.toBeInstanceOf(CatalogInputError);
  });

  it('선택한 메뉴 중 하나라도 비활성이면 fail-closed한다', async () => {
    const { service, prisma } = harness();
    prisma.cafeMenu.findMany.mockResolvedValueOnce([]);

    await expect(
      service.quote(
        {
          paymentMethod: PaymentMethod.CASH,
          items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [] }],
        },
        QUOTED_AT,
      ),
    ).rejects.toBeInstanceOf(PricingUnavailableError);
  });

  it('결제 수단별 CafeAccount 계약과 중복 line·option을 검증한다', async () => {
    const { service } = harness();

    await expect(
      service.quote({
        paymentMethod: PaymentMethod.POINT,
        items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [] }],
      }),
    ).rejects.toBeInstanceOf(CatalogInputError);
    await expect(
      service.quote({
        paymentMethod: PaymentMethod.CASH,
        cafeAccountId: 61n,
        items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [] }],
      }),
    ).rejects.toBeInstanceOf(CatalogInputError);
    await expect(
      service.quote({
        paymentMethod: PaymentMethod.CASH,
        items: [
          { clientLineId: 'same', menuId: 31n, quantity: 1, optionIds: [] },
          { clientLineId: ' same ', menuId: 31n, quantity: 1, optionIds: [] },
        ],
      }),
    ).rejects.toBeInstanceOf(CatalogInputError);
    await expect(
      service.quote({
        paymentMethod: PaymentMethod.CASH,
        items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [51n, 51n] }],
      }),
    ).rejects.toBeInstanceOf(CatalogInputError);
  });

  it('옵션 합계와 line 합계의 signed BIGINT 초과를 차단한다', async () => {
    const { service, prisma } = harness();
    prisma.cafeMenu.findMany.mockResolvedValueOnce([
      menu({ base_price: 9_223_372_036_854_775_807n }),
    ]);

    await expect(
      service.quote(
        {
          paymentMethod: PaymentMethod.CASH,
          items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [51n] }],
        },
        QUOTED_AT,
      ),
    ).rejects.toBeInstanceOf(PricingUnavailableError);
  });

  it('weekly_free_week_start가 SUNDAY가 아니면 fail-closed한다', async () => {
    const { service, prisma } = harness();
    prisma.cafeSetting.findFirst.mockResolvedValueOnce({ value: 'MONDAY' });

    await expect(
      service.quote(
        {
          paymentMethod: PaymentMethod.CASH,
          items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [] }],
        },
        QUOTED_AT,
      ),
    ).rejects.toBeInstanceOf(PricingUnavailableError);
  });

  it('DB 조회 오류를 성공 결과로 바꾸지 않는다', async () => {
    const { service, prisma } = harness();
    const databaseError = new Error('database unavailable');
    prisma.cafeMenu.findMany.mockRejectedValueOnce(databaseError);

    await expect(
      service.quote(
        {
          paymentMethod: PaymentMethod.CASH,
          items: [{ clientLineId: 'line', menuId: 31n, quantity: 1, optionIds: [] }],
        },
        QUOTED_AT,
      ),
    ).rejects.toBe(databaseError);
  });
});
