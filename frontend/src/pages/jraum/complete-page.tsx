import { Navigate } from 'react-router-dom';

/**
 * `/jraum/complete` 북마크 호환 — 주문 화면 + 완료 모달 phase.
 */
export function JraumCompletePage() {
  return (
    <Navigate
      to="/jraum/menu"
      replace
      state={{ openCheckout: true, checkoutPhase: 'complete' }}
    />
  );
}
