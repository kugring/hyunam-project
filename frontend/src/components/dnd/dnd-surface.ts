/**
 * DnD 연출 클래스 모음 — 기존 그림자·모션 토큰 유틸만 조합한다.
 * 토큰 파일은 건드리지 않는다. 새 토큰이 오면 이 파일만 갈아끼운다.
 */

/** 집어 든 카드 — 목록 위에 떠 보이게 (item-hover + key-glow를 한 겹으로) */
export const dndOverlayShellClass =
  'rounded-xl border-2 border-area-worship/60 bg-worship-item-bg ring-2 ring-area-worship/50 ring-offset-2 ring-offset-background [box-shadow:var(--shadow-worship-item-hover),var(--shadow-worship-key-glow)]';

/** reduced-motion이 아닐 때만 덧붙일 변형 — 확실히 들려 보이게 */
export const dndOverlayLiftClass =
  'scale-[1.12] -rotate-[4deg] -translate-y-5 will-change-transform';

/** 제거 드롭 영역 — 레이아웃 흐름 밖 오버레이 */
export const dndRemoveOverlayClass =
  'absolute inset-x-3 bottom-3 z-20 shadow-dock bg-card/95 backdrop-blur-sm';
