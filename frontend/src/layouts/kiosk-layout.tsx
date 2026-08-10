import { Outlet, useLocation } from 'react-router-dom';
import { KioskSessionProvider } from '@/features/jraum/kiosk-session';
import { DomainFloat } from '@/layouts/domain-float';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

/**
 * 키오스크 채널 chrome.
 * ONE Mobile POP(`font-kiosk`). 상단 스텝바 없음.
 * 라우트 enter는 page-in(320ms). Portal 모달은 각 Content에 font-kiosk를 붙인다.
 */
export function KioskLayout() {
  useLayoutTheme('jraum');
  const { pathname } = useLocation();

  return (
    <KioskSessionProvider>
      <div
        data-channel="jraum-kiosk"
        className="relative min-h-dvh bg-background font-kiosk text-foreground"
      >
        <main className="min-h-dvh">
          <div
            key={pathname}
            className="min-h-dvh [animation:page-in_var(--duration-slow)_var(--ease-out)_both] motion-reduce:animate-none"
          >
            <Outlet />
          </div>
        </main>
        <DomainFloat />
      </div>
    </KioskSessionProvider>
  );
}
