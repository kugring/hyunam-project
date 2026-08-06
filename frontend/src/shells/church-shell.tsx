import { Outlet } from 'react-router-dom';
import { ShellNavLink } from '@/shells/shell-nav-link';
import { useShellTheme } from '@/shells/use-shell-theme';

const LINKS = [
  { to: '/church', label: '홈', end: true },
  { to: '/church/about', label: '소개', end: false },
  { to: '/church/notices', label: '공지', end: false },
  { to: '/church/community', label: '자유게시판', end: false },
  { to: '/church/bulletins', label: '주보', end: false },
  { to: '/church/sermons', label: '설교', end: false },
  { to: '/church/special-events', label: '특별집회', end: false },
  { to: '/church/resources', label: '자료실', end: false },
  { to: '/church/galleries', label: '갤러리', end: false },
  { to: '/church/departments', label: '부서', end: false },
  { to: '/church/others', label: '기타 조직', end: false },
  { to: '/worship', label: 'Worship', end: false },
  { to: '/me', label: '내 프로필', end: false },
  { to: '/dev', label: '검수', end: false },
] as const;

export function ChurchShell() {
  useShellTheme('church');

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between lg:p-6">
          <p className="text-lg font-semibold">현암교회</p>
          <nav className="flex flex-wrap gap-1" aria-label="공개 교회">
            {LINKS.map((link) => (
              <ShellNavLink key={link.to} to={link.to} end={link.end}>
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
