import { useState } from 'react';

/**
 * localStorage에 JSON으로 남기는 취향 상태.
 * parse 실패·손상·저장 실패는 조용히 fallback을 쓴다.
 */
export function usePersistentState<T>(
  key: string,
  fallback: T,
  parse: (raw: unknown) => T | null,
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      const parsed = parse(JSON.parse(raw) as unknown);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  });

  function setPersistent(next: T) {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* 용량 초과·프라이빗 모드 — 취향이 안 남는 것이 화면을 깨뜨릴 이유는 없다 */
    }
  }

  return [value, setPersistent];
}
