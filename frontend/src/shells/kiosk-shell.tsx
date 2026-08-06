import { Outlet } from 'react-router-dom';
import { KioskSessionProvider } from '@/jraum/kiosk-session';
import { ShellNavLink } from '@/shells/shell-nav-link';
import { useShellTheme } from '@/shells/use-shell-theme';

const LINKS = [
  { to: '/jraum/start', label: '대기' },
  { to: '/jraum/payment', label: '결제수단' },
  { to: '/jraum/pin', label: 'PIN' },
  { to: '/jraum/menu', label: '메뉴' },
  { to: '/jraum/review', label: '확인' },
  { to: '/dev', label: '검수' },
] as const;

export function KioskShell() {
  useShellTheme('jraum');

  return (
    <KioskSessionProvider>
      <div className="min-h-dvh bg-background font-kiosk text-foreground">
        <header className="border-b border-border">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-lg font-semibold">제이라움 키오스크</p>
            <nav className="flex flex-wrap gap-1 font-sans" aria-label="키오스크 흐름(개발)">
              {LINKS.map((link) => (
                <ShellNavLink key={link.to} to={link.to}>
                  {link.label}
                </ShellNavLink>
              ))}
            </nav>
          </div>
        </header>
        <main>
          <Outlet />
        </main>
      </div>
    </KioskSessionProvider>
  );
}
