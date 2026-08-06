import { Outlet } from 'react-router-dom';
import { ShellNavLink } from '@/shells/shell-nav-link';
import { useShellTheme } from '@/shells/use-shell-theme';

const LINKS = [
  { to: '/jraum/keeper', label: '대시보드', end: true },
  { to: '/jraum/keeper/orders', label: '주문' },
  { to: '/jraum/keeper/cash-requests', label: '현금 요청' },
  { to: '/jraum/keeper/accounts', label: '계정' },
  { to: '/jraum/keeper/point-charges', label: '충전' },
  { to: '/jraum/keeper/ledger', label: '원장' },
  { to: '/jraum/keeper/menus', label: '메뉴' },
  { to: '/jraum/keeper/settings', label: '설정' },
] as const;

export function KeeperShell() {
  useShellTheme('jraum');

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 lg:flex-row lg:p-6">
        <aside className="w-full shrink-0 lg:w-56">
          <p className="mb-3 text-lg font-semibold">카페지기</p>
          <nav className="flex flex-col gap-1" aria-label="카페지기">
            {LINKS.map((link) => (
              <ShellNavLink key={link.to} to={link.to} end={'end' in link ? link.end : false}>
                {link.label}
              </ShellNavLink>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
