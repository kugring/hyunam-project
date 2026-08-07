import { Link, Outlet } from 'react-router-dom';
import { LayoutNavLink } from '@/layouts/layout-nav-link';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

const PRIMARY = [
  { to: '/worship', label: '홈', end: true },
  { to: '/worship/praises/p1', label: '찬양팀' },
  { to: '/worship/choirs/c1', label: '성가대' },
] as const;

const SECONDARY = [
  { to: '/worship/manage/praises', label: '찬양팀 관리' },
  { to: '/worship/manage/choirs', label: '성가대 관리' },
  { to: '/church', label: '교회' },
  { to: '/me', label: '내 프로필' },
] as const;

export function WorshipLayout() {
  useLayoutTheme('church');

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3 lg:px-6 lg:py-3.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Link to="/worship" className="text-lg font-semibold tracking-tight hover:opacity-80">
              Worship
            </Link>
            <nav className="flex flex-wrap gap-1" aria-label="Worship 주요">
              {PRIMARY.map((link) => (
                <LayoutNavLink key={link.to} to={link.to} end={'end' in link ? link.end : false}>
                  {link.label}
                </LayoutNavLink>
              ))}
            </nav>
          </div>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground" aria-label="Worship 부가">
            {SECONDARY.map((link) => (
              <Link key={link.to} to={link.to} className="hover:text-foreground">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
