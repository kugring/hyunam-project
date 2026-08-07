import { Navigate } from 'react-router-dom';

/**
 * `/jraum/review` 북마크 호환 — 주문 화면 + 결제 확인 모달.
 */
export function JraumReviewPage() {
  return (
    <Navigate to="/jraum/menu" replace state={{ openCheckout: true, checkoutPhase: 'review' }} />
  );
}
