import { Outlet } from 'react-router-dom';
import { Sidebar, SidebarNav, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { DomainFloat } from '@/layouts/domain-float';
import { LayoutNavLink } from '@/layouts/layout-nav-link';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

const LINKS = [
  { to: '/church/manage', label: '대시보드', end: true },
  { to: '/church/manage/users', label: '사용자' },
  { to: '/church/manage/positions', label: '직책' },
  { to: '/church/manage/permissions', label: '위임' },
  { to: '/church/manage/notices', label: '공지' },
  { to: '/church/manage/community', label: '자유게시판' },
  { to: '/church/manage/bulletins', label: '주보' },
  { to: '/church/manage/media', label: '미디어' },
  { to: '/church/manage/resources', label: '자료실' },
  { to: '/church/manage/galleries', label: '갤러리' },
  { to: '/church/manage/departments', label: '부서' },
  { to: '/church/manage/others', label: '기타 조직' },
  { to: '/church/manage/audit', label: '감사' },
] as const;

export function ManageLayout() {
  useLayoutTheme('church');

  return (
    <SidebarProvider>
      <div className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 lg:flex-row lg:gap-6 lg:p-6">
          <div className="flex items-center justify-between lg:hidden">
            <p className="text-lg font-semibold">교회 관리</p>
            <SidebarTrigger />
          </div>
          <Sidebar title="교회 관리">
            <SidebarNav aria-label="교회 관리">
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
