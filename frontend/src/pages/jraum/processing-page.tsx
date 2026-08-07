import { Navigate } from 'react-router-dom';

/**
 * `/jraum/processing` 북마크 호환 — 주문 화면 + 결제 처리 모달 phase.
 */
export function JraumProcessingPage() {
  return (
    <Navigate
      to="/jraum/menu"
      replace
      state={{ openCheckout: true, checkoutPhase: 'processing' }}
    />
  );
}
