import { Outlet, useLocation } from 'react-router-dom';
import { KioskSessionProvider } from '@/features/jraum/kiosk-session';
import { LayoutNavLink } from '@/layouts/layout-nav-link';
import { useLayoutTheme } from '@/layouts/use-layout-theme';
import { cn } from '@/lib/utils';

const LINKS = [
  { to: '/jraum/start', label: '대기' },
  { to: '/jraum/payment', label: '결제수단' },
  { to: '/jraum/pin', label: 'PIN' },
  { to: '/jraum/menu', label: '메뉴' },
  { to: '/jraum/review', label: '확인' },
  { to: '/dev', label: '검수' },
] as const;

export function KioskLayout() {
  useLayoutTheme('jraum');
  const { pathname } = useLocation();
  const isIdle = pathname === '/jraum/start' || pathname === '/jraum' || pathname === '/jraum/';

  return (
    <KioskSessionProvider>
      <div className="relative min-h-dvh bg-background font-kiosk text-foreground">
        {/* 검수 내비만 — 키오스크 본문은 풀스크린. IDLE에서는 거의 숨김 */}
        <nav
          className={cn(
            'pointer-events-none absolute inset-x-0 top-0 z-50 flex justify-end p-2 font-sans',
            isIdle ? 'opacity-0 hover:opacity-100 focus-within:opacity-100' : 'opacity-60 hover:opacity-100',
          )}
          aria-label="키오스크 흐름(개발)"
        >
          <div className="pointer-events-auto flex max-w-full flex-wrap justify-end gap-0.5 rounded-md bg-background/80 p-1 shadow-xs backdrop-blur-sm">
            {LINKS.map((link) => (
              <LayoutNavLink key={link.to} to={link.to}>
                {link.label}
              </LayoutNavLink>
            ))}
          </div>
        </nav>
        <main className="min-h-dvh">
          <Outlet />
        </main>
      </div>
    </KioskSessionProvider>
  );
}
