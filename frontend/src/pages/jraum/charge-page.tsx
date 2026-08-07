import { Navigate } from 'react-router-dom';

/**
 * `/jraum/charge` 북마크 호환 — 주문 화면 + 충전 모달로 통합.
 * 풀페이지 충전은 사용하지 않는다.
 */
export function JraumChargePage() {
  return <Navigate to="/jraum/menu" replace state={{ openCharge: true }} />;
}
