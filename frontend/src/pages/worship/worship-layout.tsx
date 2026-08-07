import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** 공통 페이지 골격 — 제목·역할 설명·주요 액션·본문 */
export function WorshipPage({
  title,
  description,
  actions,
  children,
  wide,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        'mx-auto flex w-full flex-col gap-5 p-4 lg:gap-6 lg:p-8',
        wide ? 'max-w-7xl' : 'max-w-5xl',
      )}
    >
      <header
        className={cn(
          'relative overflow-hidden rounded-2xl border border-worship-item-border',
          'bg-worship-hero shadow-worship-item',
          'px-4 py-4 sm:px-5 sm:py-5',
          'flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between',
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-10 size-40 rounded-full bg-worship-wash-strong blur-2xl"
        />
        <div className="relative min-w-0 border-l-4 border-area-worship pl-4">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-area-worship-text uppercase">
            Worship
          </p>
          <h1 className="mt-1 font-sans text-2xl font-semibold tracking-tight text-foreground lg:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground lg:text-base">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="relative flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </header>
      {children}
    </div>
  );
}

/** 스캔용 행 — 사이드 레일 + 호버면. meta는 본문 쪽, trailing은 우측 고정. */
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
        'flex flex-col gap-2 border-l-2 border-transparent py-3.5 pl-3 pr-3',
        'transition-[background-color,border-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'hover:border-area-worship hover:bg-worship-item-hover-bg active:bg-muted/70',
        'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
        'sm:flex-row sm:items-center sm:gap-6',
      )}
    >
      <span className="min-w-0 flex-1 font-medium text-foreground">{title}</span>
      {meta ? (
        <span className="min-w-0 flex-[1.1] text-sm text-muted-foreground sm:max-w-md">{meta}</span>
      ) : null}
      {trailing ? (
        <span className="shrink-0 text-sm tabular-nums sm:ml-auto">{trailing}</span>
      ) : null}
    </Link>
  );
}

export function WorshipList({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-worship-item-border bg-worship-panel shadow-worship-item">
      {children}
    </ul>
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
                ? 'bg-secondary font-semibold text-secondary-foreground shadow-[inset_0_-2px_0_0_var(--area-worship)]'
                : 'text-muted-foreground hover:bg-worship-item-hover-bg active:bg-muted/80',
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
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold',
        status === 'CONFIRMED'
          ? 'border border-worship-chip-0-border bg-worship-chip-0-bg text-worship-chip-0-text shadow-[inset_0_1px_0_0_var(--worship-highlight-inset)]'
          : 'bg-muted text-muted-foreground',
      )}
    >
      {status === 'CONFIRMED' ? '확정' : '초안'}
    </span>
  );
}

export function BackToOrg({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="rounded-sm text-sm text-area-worship-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {label}
    </Link>
  );
}
