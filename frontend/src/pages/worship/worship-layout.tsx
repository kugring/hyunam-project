import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { SurfacePanel } from '@/components/worship/surface-panel';
import { cn } from '@/lib/utils';

/** Worship 본문 셸 — 페이지마다 max-width·좌우 패딩을 동일하게 유지 */
export const WORSHIP_CONTENT_SHELL =
  'mx-auto flex w-full max-w-5xl animate-reveal-up flex-col p-4 lg:p-6 xl:p-8';

export function WorshipPage({
  title,
  description,
  actions,
  children,
  eyebrow,
  fillHeight,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  eyebrow?: string;
  /** main 높이를 채워 하단 액션 바가 뷰포트 바닥에 붙게 함 */
  fillHeight?: boolean;
}) {
  return (
    <div
      className={cn(
        WORSHIP_CONTENT_SHELL,
        'gap-6 lg:gap-7',
        fillHeight && 'min-h-full flex-1',
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-area-worship-text">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-tight text-foreground lg:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-1.5 max-w-2xl text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

/** 스캔용 행 — 패널 안에서 면/여백으로 구분 */
export function WorshipListLink({
  to,
  title,
  meta,
  trailing,
  leading,
}: {
  to: string;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  leading?: ReactNode;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'flex flex-col gap-1 px-4 py-3.5 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'hover:bg-area-worship-soft/55 active:bg-area-worship-soft/80',
        'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
        'sm:flex-row sm:items-center sm:justify-between sm:gap-4',
      )}
    >
      <span className="flex min-w-0 items-center gap-3 font-medium">
        {leading}
        <span className="min-w-0 truncate">{title}</span>
      </span>
      {(meta || trailing) && (
        <span className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
          {meta}
          {trailing}
        </span>
      )}
    </Link>
  );
}

export function WorshipList({ children }: { children: ReactNode }) {
  return (
    <SurfacePanel>
      <ul className="divide-y divide-border/80">{children}</ul>
    </SurfacePanel>
  );
}

export function OrgSubNav({
  base,
  kind,
}: {
  base: string;
  kind: 'praise' | 'choir';
}) {
  const links =
    kind === 'praise'
      ? [
          { to: base, label: '개요', end: true },
          { to: `${base}/setlists`, label: '콘티', end: false },
          { to: `${base}/lineups`, label: '편성', end: false },
          { to: `${base}/members`, label: '구성원', end: false },
          { to: '/worship/songs', label: '곡', end: false },
        ]
      : [
          { to: base, label: '개요', end: true },
          { to: `${base}/setlists`, label: '콘티', end: false },
          { to: `${base}/lineups`, label: '편성', end: false },
          { to: `${base}/members`, label: '구성원', end: false },
        ];

  return (
    <nav
      className="flex flex-wrap gap-1 rounded-xl bg-surface-sunken/80 p-1 ring-1 ring-border/60"
      aria-label="조직 하위"
    >
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          className={({ isActive }) =>
            cn(
              'rounded-lg px-3 py-1.5 text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              isActive
                ? 'bg-surface-raised font-semibold text-area-worship-text shadow-raised'
                : 'text-muted-foreground hover:bg-surface-raised/70 hover:text-foreground',
            )
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Lineup.status 전용. 콘티(Setlist)에 status가 없으므로 라벨에 「편성」을 붙인다. */
export function StatusBadge({ status }: { status: 'DRAFT' | 'CONFIRMED' }) {
  return (
    <Badge
      variant={status === 'CONFIRMED' ? 'success' : 'warning'}
      className={
        status === 'CONFIRMED'
          ? 'border-success-border bg-success-bg font-semibold text-success-text ring-1 ring-success-solid/30'
          : 'border-warning-border bg-warning-bg font-semibold text-warning-text ring-1 ring-warning-solid/35'
      }
    >
      {status === 'CONFIRMED' ? '편성 확정' : '편성 초안'}
    </Badge>
  );
}

export function BackToOrg({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="rounded-sm text-sm font-medium text-area-worship-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {label}
    </Link>
  );
}
