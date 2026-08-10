import { Navigate } from 'react-router-dom';

/** 장바구니는 메뉴 화면 우측 패널과 동일. 별도 URL만 유지. */
export function JraumCartPage() {
  return <Navigate to="/jraum/menu" replace />;
}
