import { Outlet } from 'react-router-dom';
import { ShellNavLink } from '@/shells/shell-nav-link';
import { useShellTheme } from '@/shells/use-shell-theme';

const LINKS = [
  { to: '/worship', label: '홈', end: true },
  { to: '/worship/praises/p1', label: '주일 찬양팀' },
  { to: '/worship/choirs/c1', label: '주일 성가대' },
  { to: '/worship/manage/praises', label: '찬양팀 관리' },
  { to: '/worship/manage/choirs', label: '성가대 관리' },
  { to: '/church', label: '교회' },
  { to: '/me', label: '내 프로필' },
] as const;

export function WorshipShell() {
  useShellTheme('church');

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between lg:p-6">
          <p className="text-lg font-semibold">Worship</p>
          <nav className="flex flex-wrap gap-1" aria-label="Worship">
            {LINKS.map((link) => (
              <ShellNavLink key={link.to} to={link.to} end={'end' in link ? link.end : false}>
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
  );
}
