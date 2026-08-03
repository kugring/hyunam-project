import { PricingSource } from '@prisma/client';
import { priceLine, PriceContext } from './pricing';

const baseCtx: PriceContext = {
  is_all_free: false,
  menu_is_free: false,
  promo_free: false,
  promo_amount_off: 0,
  weekly_free_eligible: false,
};

describe('priceLine (정책 §1.3 적용 순서)', () => {
  it('일반: (메뉴+옵션)*수량', () => {
    const r = priceLine({ menu_price: 3000, quantity: 2, option_prices: [500, 300] }, baseCtx);
    expect(r.pricing_source).toBe(PricingSource.NORMAL);
    expect(r.unit_price).toBe(3800);
    expect(r.item_total).toBe(7600);
    expect(r.free_quantity).toBe(0);
  });

  it('is_all_free → EVENT_FREE 0원', () => {
    const r = priceLine({ menu_price: 3000, quantity: 2, option_prices: [500] }, { ...baseCtx, is_all_free: true });
    expect(r.pricing_source).toBe(PricingSource.EVENT_FREE);
    expect(r.item_total).toBe(0);
    expect(r.free_quantity).toBe(2);
  });

  it('menu.is_free → EVENT_FREE', () => {
    const r = priceLine({ menu_price: 3000, quantity: 1, option_prices: [] }, { ...baseCtx, menu_is_free: true });
    expect(r.pricing_source).toBe(PricingSource.EVENT_FREE);
    expect(r.item_total).toBe(0);
  });

  it('promo FREE → EVENT_FREE', () => {
    const r = priceLine({ menu_price: 3000, quantity: 1, option_prices: [] }, { ...baseCtx, promo_free: true });
    expect(r.pricing_source).toBe(PricingSource.EVENT_FREE);
  });

  it('AMOUNT_OFF: 단가에서 차감', () => {
    const r = priceLine({ menu_price: 3000, quantity: 2, option_prices: [500] }, { ...baseCtx, promo_amount_off: 1000 });
    expect(r.pricing_source).toBe(PricingSource.NORMAL);
    expect(r.unit_price).toBe(2500); // 3500 - 1000
    expect(r.item_total).toBe(5000);
  });

  it('AMOUNT_OFF 합산: ALL_MENUS+MENU 동시(결정 12A)', () => {
    // 합산 값(예: 1000+500=1500)이 promo_amount_off로 넘어온다
    const r = priceLine({ menu_price: 3000, quantity: 1, option_prices: [] }, { ...baseCtx, promo_amount_off: 1500 });
    expect(r.unit_price).toBe(1500);
  });

  it('AMOUNT_OFF: 단가 0 클램프(음수 방지)', () => {
    const r = priceLine({ menu_price: 1000, quantity: 3, option_prices: [] }, { ...baseCtx, promo_amount_off: 5000 });
    expect(r.unit_price).toBe(0);
    expect(r.item_total).toBe(0);
  });

  it('주간무료: WEEKLY_FREE, 수량 1, free_quantity 1', () => {
    const r = priceLine(
      { menu_price: 3000, quantity: 1, option_prices: [500], apply_weekly_free: true },
      { ...baseCtx, weekly_free_eligible: true },
    );
    expect(r.pricing_source).toBe(PricingSource.WEEKLY_FREE);
    expect(r.item_total).toBe(0);
    expect(r.free_quantity).toBe(1);
  });

  it('우선순위: 이벤트무료가 금액할인·주간무료보다 앞', () => {
    const r = priceLine(
      { menu_price: 3000, quantity: 1, option_prices: [], apply_weekly_free: true },
      { ...baseCtx, is_all_free: true, promo_amount_off: 1000, weekly_free_eligible: true },
    );
    expect(r.pricing_source).toBe(PricingSource.EVENT_FREE);
  });

  it('우선순위: 금액할인이 주간무료보다 앞(정책 순서 3→4)', () => {
    const r = priceLine(
      { menu_price: 3000, quantity: 1, option_prices: [], apply_weekly_free: true },
      { ...baseCtx, promo_amount_off: 500, weekly_free_eligible: true },
    );
    expect(r.pricing_source).toBe(PricingSource.NORMAL);
    expect(r.unit_price).toBe(2500);
  });
});
