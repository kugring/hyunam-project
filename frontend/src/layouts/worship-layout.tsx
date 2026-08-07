import { MoreHorizontal } from 'lucide-react';
import { Link, Outlet, useMatches } from 'react-router-dom';
import type { RouteChrome } from '@/app/routes';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DomainFloat } from '@/layouts/domain-float';
import { LayoutNavLink } from '@/layouts/layout-nav-link';
import { useLayoutTheme } from '@/layouts/use-layout-theme';

const PRIMARY = [
  { to: '/worship', label: '홈', end: true },
  { to: '/worship/praises/p1', label: '찬양팀' },
  { to: '/worship/choirs/c1', label: '성가대' },
  { to: '/worship/songs', label: '곡' },
] as const;

const SECONDARY = [
  { to: '/worship/manage/praises', label: '찬양팀 관리' },
  { to: '/worship/manage/choirs', label: '성가대 관리' },
  { to: '/church', label: '교회' },
  { to: '/me', label: '내 프로필' },
] as const;

export function WorshipLayout() {
  useLayoutTheme('church');
  const matches = useMatches();
  const workspace = matches.some(
    (m) => (m.handle as RouteChrome | undefined)?.chrome === 'workspace',
  );

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        {workspace ? (
          <div className="flex h-14 w-full items-center justify-between gap-3 px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/worship"
                className="shrink-0 rounded-sm text-lg font-semibold tracking-tight hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="부가 메뉴"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <MoreHorizontal className="size-5" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {SECONDARY.map((link) => (
                  <DropdownMenuItem key={link.to} asChild>
                    <Link to={link.to}>{link.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : (
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3 lg:px-6 lg:py-3.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Link
                to="/worship"
                className="rounded-sm text-lg font-semibold tracking-tight hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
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
                <Link
                  key={link.to}
                  to={link.to}
                  className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>
      <main>
        <Outlet />
      </main>
      <DomainFloat />
    </div>
  );
}
