import { PricingSource } from '@prisma/client';

/**
 * 주문 가격 계산 — 정책 §1.3 (서버 권위, 클라이언트 total_price 불신).
 * 골격: 시그니처와 규칙 순서를 확정. 실제 DB 조회·프로모션 평가는 OrdersService에서 주입.
 *
 * 적용 순서:
 *   1) 메뉴·옵션 기본가 합산
 *   2) is_all_free | Menu.is_free | 활성 Promotion(FREE) → EVENT_FREE, 0원 (주간 스킵)
 *   3) 활성 Promotion(AMOUNT_OFF) 적용, 단가 최소 0 클램프. ALL_MENUS+MENU 동시 활성이면 합산(결정 12A)
 *   4) 주간 무료 요청·자격·미사용 → 해당 라인 WEEKLY_FREE, usage 생성
 *   5) 그 외 NORMAL
 */
export interface PriceLineInput {
  menu_price: number;
  quantity: number;
  option_prices: number[]; // 옵션별 단가
  apply_weekly_free?: boolean;
}

export interface PriceContext {
  is_all_free: boolean;
  menu_is_free: boolean;
  promo_free: boolean; // 활성 FREE 프로모션 존재
  promo_amount_off: number; // 합산된 AMOUNT_OFF (ALL_MENUS+MENU)
  weekly_free_eligible: boolean; // is_staff && 미사용 && 포인트 주문
}

export interface PriceLineResult {
  unit_price: number;
  item_total: number;
  free_quantity: number;
  pricing_source: PricingSource;
}

export function priceLine(line: PriceLineInput, ctx: PriceContext): PriceLineResult {
  const optionSum = line.option_prices.reduce((a, b) => a + b, 0);
  const baseUnit = line.menu_price + optionSum;

  // 2) 이벤트 무료
  if (ctx.is_all_free || ctx.menu_is_free || ctx.promo_free) {
    return { unit_price: 0, item_total: 0, free_quantity: line.quantity, pricing_source: PricingSource.EVENT_FREE };
  }

  // 3) 금액 할인 (단가 최소 0)
  if (ctx.promo_amount_off > 0) {
    const discounted = Math.max(0, baseUnit - ctx.promo_amount_off);
    return {
      unit_price: discounted,
      item_total: discounted * line.quantity,
      free_quantity: 0,
      pricing_source: PricingSource.NORMAL,
    };
  }

  // 4) 주간 무료 (수량 1 고정 — 호출부에서 강제)
  if (line.apply_weekly_free && ctx.weekly_free_eligible) {
    return { unit_price: 0, item_total: 0, free_quantity: 1, pricing_source: PricingSource.WEEKLY_FREE };
  }

  // 5) 일반
  return {
    unit_price: baseUnit,
    item_total: baseUnit * line.quantity,
    free_quantity: 0,
    pricing_source: PricingSource.NORMAL,
  };
}
