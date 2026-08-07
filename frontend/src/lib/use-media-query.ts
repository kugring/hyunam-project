import { useEffect, useState } from 'react';

/**
 * `window.matchMedia` 구독 훅.
 * SSR이 없으므로 첫 렌더에서 `matchMedia`로 초기값을 잡는다(레이아웃 점프 방지).
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}
