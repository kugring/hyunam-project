import { Navigate } from 'react-router-dom';

/** 폐기: 시작·결제수단은 `/jraum/start`로 통합. */
export function JraumPaymentPage() {
  return <Navigate to="/jraum/start" replace />;
}
