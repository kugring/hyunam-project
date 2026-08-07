import { Outlet } from 'react-router-dom';
import { Sidebar, SidebarNav, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { DomainFloat } from '@/layouts/domain-float';
import { LayoutNavLink } from '@/layouts/layout-nav-link';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

const LINKS = [
  { to: '/jraum/keeper', label: '대시보드', end: true },
  { to: '/jraum/keeper/orders', label: '주문' },
  { to: '/jraum/keeper/cash-requests', label: '현금 요청' },
  { to: '/jraum/keeper/accounts', label: '계정' },
  { to: '/jraum/keeper/point-charges', label: '충전' },
  { to: '/jraum/keeper/ledger', label: '원장' },
  { to: '/jraum/keeper/menus', label: '메뉴' },
  { to: '/jraum/keeper/options', label: '옵션' },
  { to: '/jraum/keeper/promotions', label: '프로모션' },
  { to: '/jraum/keeper/settings', label: '설정' },
  { to: '/jraum/keeper/audit', label: '감사' },
] as const;

export function KeeperLayout() {
  useLayoutTheme('jraum');

  return (
    <SidebarProvider>
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 lg:flex-row lg:gap-6 lg:p-6">
          <div className="flex items-center justify-between lg:hidden">
            <p className="text-lg font-semibold">카페지기</p>
            <SidebarTrigger />
          </div>
          <Sidebar title="카페지기">
            <SidebarNav aria-label="카페지기">
              {LINKS.map((link) => (
                <LayoutNavLink key={link.to} to={link.to} end={'end' in link ? link.end : false}>
                  {link.label}
                </LayoutNavLink>
              ))}
            </SidebarNav>
          </Sidebar>
          <main className="min-w-0 flex-1">
            <Outlet />
          </main>
        </div>
        <DomainFloat />
      </div>
    </SidebarProvider>
  );
}
