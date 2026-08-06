import { Outlet } from 'react-router-dom';
import { ShellNavLink } from '@/shells/shell-nav-link';
import { useShellTheme } from '@/shells/use-shell-theme';

const LINKS = [
  { to: '/church/manage', label: '대시보드', end: true },
  { to: '/church/manage/users', label: '사용자' },
  { to: '/church/manage/positions', label: '직책' },
  { to: '/church/manage/permissions', label: '위임' },
  { to: '/church/manage/notices', label: '공지' },
  { to: '/church/manage/media', label: '미디어' },
  { to: '/church/manage/departments', label: '부서' },
  { to: '/church/manage/others', label: '기타 조직' },
  { to: '/church/manage/audit', label: '감사' },
] as const;

export function ManageShell() {
  useShellTheme('church');

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 lg:flex-row lg:p-6">
        <aside className="w-full shrink-0 lg:w-56">
          <p className="mb-3 text-lg font-semibold">교회 관리</p>
          <nav className="flex flex-col gap-1" aria-label="교회 관리">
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
