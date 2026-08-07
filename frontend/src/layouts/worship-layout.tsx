import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Church,
  Coffee,
  Home,
  Menu,
  Mic2,
  Music2,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  UserRound,
  Users,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useMatches, useNavigate } from 'react-router-dom';
import type { RouteChrome } from '@/app/routes';
import { CHOIRS, PRAISES } from '@/features/worship/worship-fixtures';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/search-input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { DomainFloat } from '@/layouts/domain-float';
import {
  buildWorshipCrumbs,
  pathMatches,
  teamChildren,
} from '@/layouts/worship-nav';
import { useLayoutTheme } from '@/layouts/use-layout-theme';
import { usePersistentState } from '@/lib/use-persistent-state';
import { getAuthMe } from '@/lib/api/resources/auth';
import type { AuthMeFixture } from '@/lib/api/fixtures';
import { cn } from '@/lib/utils';

type NavItemProps = {
  to: string;
  label: string;
  icon?: ReactNode;
  end?: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
  depth?: number;
};

function NavItem({ to, label, icon, end, collapsed, onNavigate, depth = 0 }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-2 rounded-lg text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          collapsed ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2',
          depth > 0 && !collapsed && 'ml-3 border-l border-border/70 pl-3',
          isActive
            ? 'bg-area-worship font-semibold text-primary-foreground shadow-raised'
            : 'text-sidebar-foreground hover:bg-area-worship-soft hover:text-area-worship-text',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              '[&_svg]:size-4',
              isActive ? 'text-primary-foreground' : 'text-area-worship-text',
            )}
            aria-hidden
          >
            {icon}
          </span>
          {!collapsed ? <span className="min-w-0 truncate">{label}</span> : null}
          {isActive ? <span className="sr-only">(현재 페이지)</span> : null}
        </>
      )}
    </NavLink>
  );
}

function NavGroupLabel({ children, collapsed }: { children: ReactNode; collapsed?: boolean }) {
  if (collapsed) return <div className="my-2 border-t border-sidebar-border" aria-hidden />;
  return (
    <p className="mb-1 mt-3 px-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
      {children}
    </p>
  );
}

function TeamBranch({
  kind,
  id,
  name,
  pathname,
  collapsed,
  onNavigate,
}: {
  kind: 'praise' | 'choir';
  id: string;
  name: string;
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const base = kind === 'praise' ? `/worship/praises/${id}` : `/worship/choirs/${id}`;
  const active = pathMatches(pathname, base);
  const [open, setOpen] = useState(active);

  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  if (collapsed) {
    return (
      <NavItem
        to={base}
        label={name}
        icon={kind === 'praise' ? <Users /> : <Mic2 />}
        collapsed
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-stretch gap-0.5">
        <NavItem
          to={base}
          label={name}
          icon={kind === 'praise' ? <Users /> : <Mic2 />}
          end
          onNavigate={onNavigate}
        />
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${name} 하위 메뉴 ${open ? '접기' : '펼치기'}`}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={() => setOpen((v) => !v)}
        >
          <ChevronDown
            className={cn('size-4 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </button>
      </div>
      {open ? (
        <div className="flex flex-col gap-0.5" role="group" aria-label={`${name} 하위`}>
          {teamChildren(kind, id).map((child) => (
            <NavItem
              key={child.to}
              to={child.to}
              label={child.label}
              end={child.end}
              depth={1}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function WorshipSidebarBody({
  collapsed,
  pathname,
  onNavigate,
}: {
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Worship 주 메뉴" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-3">
      <NavItem
        to="/worship"
        label="홈"
        icon={<Home />}
        end
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      <NavGroupLabel collapsed={collapsed}>라이브러리</NavGroupLabel>
      <NavItem
        to="/worship/songs"
        label="곡"
        icon={<Music2 />}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      <NavGroupLabel collapsed={collapsed}>찬양팀</NavGroupLabel>
      {PRAISES.map((org) => (
        <TeamBranch
          key={org.id}
          kind="praise"
          id={org.id}
          name={org.name}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ))}
      <NavItem
        to="/worship/manage/praises"
        label="찬양팀 관리"
        icon={<Settings2 />}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      <NavGroupLabel collapsed={collapsed}>성가대</NavGroupLabel>
      {CHOIRS.map((org) => (
        <TeamBranch
          key={org.id}
          kind="choir"
          id={org.id}
          name={org.name}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ))}
      <NavItem
        to="/worship/manage/choirs"
        label="성가대 관리"
        icon={<Settings2 />}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      <NavGroupLabel collapsed={collapsed}>채널</NavGroupLabel>
      <NavItem
        to="/church"
        label="교회 포털"
        icon={<Church />}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
      <NavItem
        to="/jraum/start"
        label="카페 키오스크"
        icon={<Coffee />}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
      <NavItem
        to="/me"
        label="내 프로필"
        icon={<UserRound />}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
    </nav>
  );
}

function WorshipTopBar({
  workspace,
  collapsed,
  onToggleCollapsed,
  onOpenMobile,
  me,
}: {
  workspace: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onOpenMobile: () => void;
  me: AuthMeFixture | null;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const crumbs = buildWorshipCrumbs(location.pathname);
  const searchId = useId();
  const [q, setQ] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('q') ?? '';
  });

  useEffect(() => {
    if (!location.pathname.startsWith('/worship/songs')) return;
    setQ(new URLSearchParams(location.search).get('q') ?? '');
  }, [location.pathname, location.search]);

  function onSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const next = q.trim();
    const params = new URLSearchParams();
    if (next) params.set('q', next);
    navigate(next ? `/worship/songs?${params.toString()}` : '/worship/songs');
  }

  // GET /auth/me: name 필수, nickname·position_name 선택.
  // 칩 1행=name(길면 truncate), 2행=position. nickname은 name과 다를 때만 title에 병기.
  const legalName = me?.name?.trim() || '사용자';
  const nickname = me?.nickname?.trim() || '';
  const roleLabel = me?.position_name?.trim() || '';
  const chipTitle = [
    legalName,
    nickname && nickname !== legalName ? `별칭 ${nickname}` : '',
    roleLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border/80 bg-background/95 px-3 shadow-raised backdrop-blur-md lg:px-4">
      <Button
        type="button"
        variant="outline"
        size="md"
        className="lg:hidden"
        aria-label="메뉴 열기"
        onClick={onOpenMobile}
      >
        <Menu className="size-5" aria-hidden />
        메뉴
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="md"
        className="hidden size-9 px-0 lg:inline-flex"
        aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
        aria-pressed={collapsed}
        onClick={onToggleCollapsed}
      >
        {collapsed ? (
          <PanelLeftOpen className="size-5" aria-hidden />
        ) : (
          <PanelLeftClose className="size-5" aria-hidden />
        )}
      </Button>

      <nav aria-label="경로" className="min-w-0 flex-1">
        <ol className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1">
                {index > 0 ? (
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                ) : null}
                {crumb.to && !last ? (
                  <Link
                    to={crumb.to}
                    className="truncate text-muted-foreground hover:text-area-worship-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={cn('truncate', last ? 'font-semibold text-foreground' : 'text-muted-foreground')}
                    aria-current={last ? 'page' : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {!workspace ? (
        <form
          onSubmit={onSearchSubmit}
          className="hidden min-w-0 max-w-xs flex-1 items-center gap-2 md:flex"
          role="search"
        >
          <label htmlFor={searchId} className="sr-only">
            곡 검색
          </label>
          <SearchInput
            id={searchId}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="곡 검색"
          />
        </form>
      ) : null}

      <div className="flex shrink-0 items-center gap-2">
        <Button asChild variant="outline" size="md" className="hidden sm:inline-flex">
          <Link to="/worship/songs">곡 라이브러리</Link>
        </Button>
        <div
          className="flex max-w-[14rem] items-center gap-2 rounded-full bg-area-worship-soft px-2.5 py-1.5 ring-1 ring-area-worship/25"
          title={chipTitle}
        >
          <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-area-worship text-xs font-semibold text-primary-foreground">
            {(legalName.charAt(0) || '?').toUpperCase()}
          </span>
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="truncate text-xs font-semibold text-area-worship-text">{legalName}</span>
            {roleLabel ? (
              <span className="truncate text-[11px] text-muted-foreground">{roleLabel}</span>
            ) : null}
          </span>
        </div>
      </div>
    </header>
  );
}

export function WorshipLayout() {
  useLayoutTheme('church');
  const location = useLocation();
  const matches = useMatches();
  const workspace = matches.some(
    (m) => (m.handle as RouteChrome | undefined)?.chrome === 'workspace',
  );
  const [collapsed, setCollapsed] = usePersistentState(
    'worship.shell.sidebarCollapsed',
    false,
    (raw) => (typeof raw === 'boolean' ? raw : null),
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [me, setMe] = useState<AuthMeFixture | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await getAuthMe();
        if (!cancelled) setMe(response.data);
      } catch {
        if (!cancelled) setMe(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 워크스페이스로 들어올 때만 접기(의존성 재실행·펼침 직후 강제 재접기 방지).
  const wasWorkspace = useRef(false);
  useEffect(() => {
    if (workspace && !wasWorkspace.current) {
      setCollapsed(true);
    }
    wasWorkspace.current = workspace;
  }, [workspace, setCollapsed]);
  const rail = collapsed;

  return (
    <div className="flex min-h-dvh bg-worship-wash font-sans text-foreground">
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex',
          rail ? 'w-[4.25rem]' : 'w-60',
        )}
        aria-label="Worship 사이드바"
      >
        <div
          className={cn(
            'flex h-14 shrink-0 items-center border-b border-sidebar-border px-3',
            rail ? 'justify-center' : 'justify-between gap-2',
          )}
        >
          <Link
            to="/worship"
            className={cn(
              'rounded-sm font-semibold tracking-tight text-area-worship-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              rail ? 'text-sm' : 'text-lg',
            )}
            title="Worship 홈"
          >
            {rail ? 'W' : 'Worship'}
          </Link>
          {!rail ? (
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label="사이드바 접기"
              onClick={() => setCollapsed(true)}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        <WorshipSidebarBody
          collapsed={rail}
          pathname={location.pathname}
        />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0" showClose>
          <SheetHeader className="border-b border-border px-4 py-3">
            <SheetTitle className="text-area-worship-text">Worship</SheetTitle>
          </SheetHeader>
          <div className="pt-2">
            <WorshipSidebarBody
              collapsed={false}
              pathname={location.pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <WorshipTopBar
          workspace={workspace}
          collapsed={rail}
          onToggleCollapsed={() => setCollapsed(!collapsed)}
          onOpenMobile={() => setMobileOpen(true)}
          me={me}
        />
        <main
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col',
            workspace ? 'overflow-hidden' : 'overflow-y-auto',
          )}
        >
          <Outlet />
        </main>
      </div>
      <DomainFloat />
    </div>
  );
}
