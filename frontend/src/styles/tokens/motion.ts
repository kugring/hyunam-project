/**
 * 모션 토큰
 * 기준 문서: 현암교회-디자인토큰.md §5
 *
 * 모션 값은 코드가 단일 기준이며 Figma 변수로 만들지 않는다.
 * 컴포넌트는 숫자를 직접 쓰지 않고 여기의 이름만 사용한다.
 */

/** 지속 시간 (ms) — §5.1 */
export const duration = {
  /** 버튼 눌림, 아이콘 토글 */
  fast: 120,
  /** 모달, 다이얼로그, 토스트 */
  base: 200,
  /** 화면·셸 전환, 복합 등장 */
  slow: 320,
  /** Church 랜딩 히어로·스크롤 Reveal 전용. 일반 UI·키오스크는 slow 이하 */
  reveal: 640,
} as const;

/** 이징 — §5.2 */
export const easing = {
  /** 등장 */
  out: 'cubic-bezier(0.16, 1, 0.3, 1)',
  /** 퇴장 */
  in: 'cubic-bezier(0.7, 0, 0.84, 0)',
} as const;

/** 단계 전환, 숫자 변화 등 제한된 강조에만 사용 — §5.2 */
export const spring = {
  type: 'spring',
  stiffness: 300,
  damping: 30,
} as const;

export type DurationToken = keyof typeof duration;
export type EasingToken = keyof typeof easing;

/**
 * 사용자가 모션 축소를 켰는지 확인한다.
 *
 * `prefers-reduced-motion: reduce`에서는 장식 목적의 모션을 제거하고
 * 상태 이해에 필요한 전환만 가능한 한 짧게 유지한다 (§5).
 * 업무 결과 전달을 애니메이션에만 의존하지 않는다는 규칙과 함께 쓴다.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 모션 축소가 켜져 있으면 0에 가깝게 줄인 지속 시간을 돌려준다. */
export function resolveDuration(token: DurationToken): number {
  return prefersReducedMotion() ? 1 : duration[token];
}
