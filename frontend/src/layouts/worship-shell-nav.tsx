import type { ReactNode } from 'react';
import {
  BookOpen,
  Building2,
  Church,
  Home,
  Library,
  ListMusic,
  Mic2,
  Settings2,
  Users,
  Wrench,
} from 'lucide-react';
import { Link, NavLink, useLocation, useParams } from 'react-router-dom';
import { CHOIRS, PRAISES } from '@/features/worship/worship-fixtures';
import { cn } from '@/lib/utils';

type WorshipShellNavProps = {
  collapsed: boolean;
  onNavigate?: () => void;
};

/**
 * Worship 앱 사이드바 정보구조.
 * 근거: docs/현암교회-화면목록.md §4 · routes `/worship/*`
 */
export function WorshipShellNav({ collapsed, onNavigate }: WorshipShellNavProps) {
  const { pathname } = useLocation();
  const params = useParams();
  const activePraiseId =
    pathname.startsWith('/worship/praises/') && params.id ? params.id : null;
  const activeChoirId =
    pathname.startsWith('/worship/choirs/') && params.id ? params.id : null;

  return (
    <div className="flex h-full flex-col gap-4">
      <div className={cn('flex items-center gap-2.5', collapsed && 'justify-center')}>
        <Link
          to="/worship"
          onClick={onNavigate}
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-area-worship text-primary-foreground',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          )}
          aria-label="Worship 홈"
        >
          <Mic2 className="size-5" aria-hidden />
        </Link>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">Worship</p>
            <p className="truncate text-xs text-muted-foreground">예배 운영 워크스페이스</p>
          </div>
        ) : null}
      </div>

      <nav aria-label="채널" className={cn('flex gap-1', collapsed && 'flex-col items-center')}>
        <ChannelChip to="/church" label="교회" icon={Church} collapsed={collapsed} onNavigate={onNavigate} />
        <ChannelChip
          to="/worship"
          label="예배"
          icon={Mic2}
          collapsed={collapsed}
          onNavigate={onNavigate}
          active
        />
        <ChannelChip
          to="/church/manage"
          label="관리"
          icon={Wrench}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      </nav>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pb-2">
        <NavGroup label="개요" collapsed={collapsed}>
          <ShellNavLink
            to="/worship"
            end
            label="홈"
            icon={Home}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
          <ShellNavLink
            to="/worship/songs"
            label="곡 라이브러리"
            icon={Library}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        </NavGroup>

        <NavGroup label="찬양팀" collapsed={collapsed}>
          {PRAISES.map((org) => {
            const base = `/worship/praises/${org.id}`;
            const open = activePraiseId === org.id;
            return (
              <div key={org.id} className="flex flex-col gap-0.5">
                <ShellNavLink
                  to={base}
                  label={org.name}
                  icon={Users}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
                {open && !collapsed ? (
                  <div className="ml-3 flex flex-col gap-0.5 border-l border-border pl-2">
                    <ShellNavLink
                      to={base}
                      end
                      label="개요"
                      icon={BookOpen}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                    <ShellNavLink
                      to={`${base}/setlists`}
                      label="콘티"
                      icon={ListMusic}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                    <ShellNavLink
                      to={`${base}/lineups`}
                      label="편성"
                      icon={Users}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                    <ShellNavLink
                      to={`${base}/members`}
                      label="구성원"
                      icon={Users}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </NavGroup>

        <NavGroup label="성가대" collapsed={collapsed}>
          {CHOIRS.map((org) => {
            const base = `/worship/choirs/${org.id}`;
            const open = activeChoirId === org.id;
            return (
              <div key={org.id} className="flex flex-col gap-0.5">
                <ShellNavLink
                  to={base}
                  label={org.name}
                  icon={Building2}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
                {open && !collapsed ? (
                  <div className="ml-3 flex flex-col gap-0.5 border-l border-border pl-2">
                    <ShellNavLink
                      to={base}
                      end
                      label="개요"
                      icon={BookOpen}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                    <ShellNavLink
                      to={`${base}/setlists`}
                      label="콘티"
                      icon={ListMusic}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                    <ShellNavLink
                      to={`${base}/lineups`}
                      label="편성"
                      icon={Users}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                    <ShellNavLink
                      to={`${base}/members`}
                      label="구성원"
                      icon={Users}
                      collapsed={false}
                      onNavigate={onNavigate}
                      dense
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </NavGroup>

        <NavGroup label="팀 관리" collapsed={collapsed}>
          <ShellNavLink
            to="/worship/manage/praises"
            label="찬양팀 관리"
            icon={Settings2}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
          <ShellNavLink
            to="/worship/manage/choirs"
            label="성가대 관리"
            icon={Settings2}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        </NavGroup>
      </div>

    </div>
  );
}

function NavGroup({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {collapsed ? (
        <span className="sr-only">{label}</span>
      ) : (
        <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </p>
      )}
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}

function ChannelChip({
  to,
  label,
  icon: Icon,
  collapsed,
  active,
  onNavigate,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  collapsed: boolean;
  active?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      title={label}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        collapsed ? 'size-9' : 'h-8 px-2.5',
        active
          ? 'bg-secondary text-secondary-foreground shadow-[inset_0_0_0_1px_var(--area-worship)]'
          : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground',
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {!collapsed ? <span>{label}</span> : <span className="sr-only">{label}</span>}
    </Link>
  );
}

function ShellNavLink({
  to,
  end,
  label,
  icon: Icon,
  collapsed,
  onNavigate,
  dense,
}: {
  to: string;
  end?: boolean;
  label: string;
  icon: typeof Home;
  collapsed: boolean;
  onNavigate?: () => void;
  dense?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      title={label}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          dense ? 'px-2 py-1.5 text-sm' : 'px-2.5 py-2 text-sm',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-secondary font-semibold text-secondary-foreground shadow-[inset_3px_0_0_0_var(--area-worship)]'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )
      }
    >
      <Icon className={cn('shrink-0', dense ? 'size-4' : 'size-[1.125rem]')} aria-hidden />
      {!collapsed ? <span className="truncate">{label}</span> : <span className="sr-only">{label}</span>}
    </NavLink>
  );
}
