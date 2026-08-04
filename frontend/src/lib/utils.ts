import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * 조건부 클래스를 합치고 Tailwind 충돌을 뒤쪽 값 우선으로 정리한다.
 * 공통 컴포넌트의 기본 클래스와 호출부 `className`을 합칠 때 사용한다.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
