import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

export type SectionNavItem = {
  to: string;
  label: string;
  end?: boolean;
};

type SectionLayoutProps = {
  title: string;
  description?: string;
  eyebrow?: string;
  visual?: ReactNode;
  nav: readonly SectionNavItem[];
  navLabel?: string;
  children: ReactNode;
  className?: string;
};

/**
 * L-SectionShell — 본문 좌 + 하위(형제) 내비 우 sticky.
 * 모바일은 상단 탭. 도메인 플로팅과 별개.
 */
export function SectionLayout({
  title,
  description,
  eyebrow = '현암교회',
  visual,
  nav,
  navLabel = '하위 메뉴',
  children,
  className,
}: SectionLayoutProps) {
  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-12 lg:gap-14 lg:px-8 lg:py-20',
        className,
      )}
    >
      <header className="max-w-2xl">
        <p className="text-sm font-semibold tracking-[0.18em] text-area-church-text uppercase">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight lg:text-5xl lg:leading-tight">
          {title}
        </h1>
        <span className="mt-5 block h-1 w-14 rounded-full bg-highlight" aria-hidden />
        {description ? (
          <p className="mt-5 max-w-xl text-base text-muted-foreground lg:text-md">{description}</p>
        ) : null}
      </header>

      {visual ? <div className="overflow-hidden rounded-2xl bg-muted">{visual}</div> : null}

      <nav
        className="flex gap-1 overflow-x-auto border-b border-border pb-px lg:hidden"
        aria-label={navLabel}
      >
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'shrink-0 px-3 py-2.5 text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                isActive
                  ? 'border-b-2 border-area-church font-medium text-area-church-text'
                  : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_13rem] lg:items-start lg:gap-14">
        <div className="min-w-0">{children}</div>

        <aside className="hidden lg:block">
          <nav
            className="sticky top-24 flex w-52 flex-col gap-1 border-l border-border pl-5"
            aria-label={navLabel}
          >
            <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {navLabel}
            </p>
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    '-ml-px border-l-2 py-2 pl-4 text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                    isActive
                      ? 'border-area-church font-medium text-area-church-text'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>
      </div>
    </div>
  );
}
