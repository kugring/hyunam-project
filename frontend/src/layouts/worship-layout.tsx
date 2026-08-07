import { useState } from 'react';
import { Outlet, useMatches } from 'react-router-dom';
import type { RouteChrome } from '@/app/routes';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { WorshipShellNav } from '@/layouts/worship-shell-nav';
import { WorshipTopbar } from '@/layouts/worship-topbar';
import { useLayoutTheme } from '@/layouts/use-layout-theme';
import { usePersistentState } from '@/lib/use-persistent-state';
import { cn } from '@/lib/utils';

/**
 * Worship 앱 셸 — 영속 사이드바 + 상단 컨텍스트 바.
 * 키오스크(jraum)에는 적용하지 않는다.
 * DomainFloat는 셸 채널 칩과 겹치므로 Worship에서는 쓰지 않는다.
 */
export function WorshipLayout() {
  useLayoutTheme('church');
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

  return (
    <div
      data-shell="worship"
      className="flex h-dvh overflow-hidden bg-worship-surface font-sans text-foreground"
    >
      <aside
        aria-label="Worship 사이드바"
        className={cn(
          'hidden shrink-0 flex-col border-r border-border bg-sidebar lg:flex',
          'bg-linear-to-b from-worship-hero-from via-sidebar to-sidebar',
          'shadow-[inset_-1px_0_0_0_var(--worship-item-border)]',
          'transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)]',
          collapsed ? 'w-[4.25rem] px-2 py-3' : 'w-60 px-3 py-4',
        )}
      >
        <WorshipShellNav collapsed={collapsed} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-4" showClose>
          <SheetHeader>
            <SheetTitle>Worship 메뉴</SheetTitle>
          </SheetHeader>
          <div className="mt-4 h-[calc(100%-2.5rem)]">
            <WorshipShellNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="worship-grain relative flex min-w-0 flex-1 flex-col bg-worship-radial">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-worship-radial-strong opacity-80"
        />
        <div className="relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col">
          <WorshipTopbar
            collapsed={collapsed}
            onToggleCollapsed={() => setCollapsed(!collapsed)}
            onOpenMobile={() => setMobileOpen(true)}
          />
          <main
            className={cn('min-h-0 flex-1', workspace ? 'overflow-hidden' : 'overflow-y-auto')}
          >
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
