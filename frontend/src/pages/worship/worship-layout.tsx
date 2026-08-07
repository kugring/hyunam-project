import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function WorshipPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">{title}</h1>
          {description ? <p className="mt-1 text-muted-foreground">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

/** 스캔용 행 — border 카드 대신 구분선 */
export function WorshipListLink({
  to,
  title,
  meta,
  trailing,
}: {
  to: string;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'flex flex-col gap-0.5 py-3.5 transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'hover:bg-muted/40 active:bg-muted/60',
        'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
        'sm:flex-row sm:items-center sm:justify-between sm:gap-4',
      )}
    >
      <span className="flex items-center gap-2 font-medium">{title}</span>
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
  return <ul className="divide-y divide-border border-y border-border">{children}</ul>;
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
    <nav className="flex flex-wrap gap-1 border-b border-border pb-3" aria-label="조직 하위">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          className={({ isActive }) =>
            cn(
              'rounded-md px-3 py-1.5 text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              isActive
                ? 'bg-secondary text-secondary-foreground'
                : 'text-muted-foreground hover:bg-muted active:bg-muted/80',
            )
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function StatusBadge({ status }: { status: 'DRAFT' | 'CONFIRMED' }) {
  return (
    <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
      {status === 'CONFIRMED' ? '확정' : '초안'}
    </span>
  );
}

export function BackToOrg({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="rounded-sm text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {label}
    </Link>
  );
}
