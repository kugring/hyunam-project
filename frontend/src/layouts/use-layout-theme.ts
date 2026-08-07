import { useEffect } from 'react';

/** 사이트·채널(레이아웃) 진입 시 브랜드 테마만 맞춘다. light/dark는 사용자·갤러리 설정을 유지한다. */
export function useLayoutTheme(theme: 'jraum' | 'church') {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}
