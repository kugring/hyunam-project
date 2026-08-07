import { Navigate } from 'react-router-dom';

/**
 * `/jraum/pin` 북마크 호환 — 시작 화면 + PIN 모달로 통합.
 * 풀페이지 PIN은 사용하지 않는다.
 */
export function JraumPinPage() {
  return <Navigate to="/jraum/start" replace state={{ openPin: true }} />;
}
