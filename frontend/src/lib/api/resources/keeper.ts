import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';

/**
 * 카페지기 쓰기.
 *
 * 여기 있는 동작은 **돈이 움직이거나 주문 상태를 바꾼다.** 그래서 fixture 모드에서
 * 성공한 척하지 않고 던진다 — "수납 확인했습니다"를 보고 넘어갔는데 서버에는 아무 일도
 * 없었다면, 손님은 음료를 받고 원장에는 기록이 없다.
 *
 * 되돌리기 개념도 도메인마다 다르다. 주문은 **취소·환불**이고 카탈로그는 **보관**이다.
 * 화면 문구도 그대로 따라간다.
 */

type Ok<T> = Promise<ApiSuccess<T>>;

function act<T>(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Ok<T> {
  const config = getApiConfig();
  if (!config.live) {
    throw new Error('실 서버에 연결했을 때만 처리됩니다.');
  }
  return apiRequest<T>({ path, method, body, config });
}

export function isLive(): boolean {
  return getApiConfig().live;
}

/* ── 현금 주문 요청 ─────────────────────────────────────────────── */

/**
 * 수납 확인. 이걸로 주문이 확정된다.
 *
 * 5분 안의 `WAITING` 요청만 확정할 수 있다 — 가격을 그동안만 보장하기 때문이다.
 * 지난 요청은 서버가 거절하고, 화면은 그 이유를 그대로 보여준다.
 */
export function confirmCashReceipt(id: string): Ok<{ order_id: string }> {
  return act(`/jraum/cash-order-requests/${id}/confirm-receipt`, 'POST');
}

export function cancelCashRequest(id: string): Ok<{ cancelled: boolean }> {
  return act(`/jraum/cash-order-requests/${id}/cancel`, 'POST');
}

/* ── 포인트 충전 요청 ───────────────────────────────────────────── */

export function completePointCharge(id: string): Ok<{ completed: boolean }> {
  return act(`/jraum/point-charge-requests/${id}/complete`, 'POST');
}

export function cancelPointCharge(id: string): Ok<{ cancelled: boolean }> {
  return act(`/jraum/point-charge-requests/${id}/cancel`, 'POST');
}

/* ── 카탈로그 ───────────────────────────────────────────────────── */

/** 메뉴 판매 중지. 소프트 삭제라 지난 주문의 메뉴 스냅샷은 그대로 남는다. */
export function archiveMenu(id: string): Ok<{ deleted: boolean }> {
  return act(`/jraum/menus/${id}`, 'DELETE');
}

export function restoreMenu(id: string): Ok<{ id: string }> {
  return act(`/jraum/menus/${id}/restore`, 'POST');
}

export function archivePromotion(id: string): Ok<{ deleted: boolean }> {
  return act(`/jraum/promotions/${id}`, 'DELETE');
}

export function restorePromotion(id: string): Ok<{ id: string }> {
  return act(`/jraum/promotions/${id}/restore`, 'POST');
}

/* ── 계정 ──────────────────────────────────────────────────────── */

/**
 * CafeAccount 보관.
 *
 * 지갑 잔액과 원장 기록은 남는다 — 포인트는 불변 복식 원장이 진실 원천이라
 * 계정을 접는다고 과거 거래가 사라지지 않는다.
 */
export function archiveCafeAccount(id: string): Ok<{ deleted: boolean }> {
  return act(`/jraum/accounts/${id}`, 'DELETE');
}

export function restoreCafeAccount(id: string): Ok<{ id: string }> {
  return act(`/jraum/accounts/${id}/restore`, 'POST');
}
