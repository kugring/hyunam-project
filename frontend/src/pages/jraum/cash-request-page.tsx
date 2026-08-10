import { Navigate, useParams } from 'react-router-dom';

/**
 * `/jraum/cash-request/:id` 북마크 호환 — 주문 화면 + 현금 대기 모달 phase.
 */
export function JraumCashRequestPage() {
  const { id } = useParams();
  return (
    <Navigate
      to="/jraum/menu"
      replace
      state={{
        openCheckout: true,
        checkoutPhase: 'cash-wait',
        cashRequestId: id,
      }}
    />
  );
}
