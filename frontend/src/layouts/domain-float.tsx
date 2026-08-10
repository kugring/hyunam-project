import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

const DOMAINS = [
  {
    to: '/church',
    label: '교회',
    match: (p: string) =>
      (p === '/church' || p.startsWith('/church/')) && !p.startsWith('/church/manage'),
  },
  {
    to: '/jraum',
    label: '제이라움',
    match: (p: string) =>
      p === '/jraum' || (p.startsWith('/jraum/') && !p.startsWith('/jraum/keeper')),
  },
  {
    to: '/worship',
    label: 'Worship',
    match: (p: string) => p === '/worship' || p.startsWith('/worship/'),
  },
  {
    to: '/church/manage',
    label: '관리',
    match: (p: string) => p.startsWith('/church/manage'),
  },
  {
    to: '/jraum/keeper',
    label: '카페지기',
    match: (p: string) => p.startsWith('/jraum/keeper'),
  },
] as const;

/**
 * 도메인 플로팅 — 기본 OFF.
 * 본문과 겹치는 제품 UI로 오해되지 않게, 명시적 opt-in만 표시한다.
 * - `VITE_SHOW_DOMAIN_FLOAT=true`
 * - 또는 localStorage `hyunam.domainFloat=1`
 */
export function shouldShowDomainFloat(): boolean {
  if (import.meta.env.VITE_SHOW_DOMAIN_FLOAT === 'true') return true;
  if (import.meta.env.VITE_SHOW_DOMAIN_FLOAT === 'false') return false;
  try {
    return globalThis.localStorage?.getItem('hyunam.domainFloat') === '1';
  } catch {
    return false;
  }
}

function activeDomain(pathname: string): (typeof DOMAINS)[number] | null {
  // manage·keeper를 더 구체적인 경로로 먼저 판정
  const ordered = [DOMAINS[3], DOMAINS[4], DOMAINS[0], DOMAINS[1], DOMAINS[2]] as const;
  for (const d of ordered) {
    if (d.match(pathname)) return d;
  }
  return null;
}

/**
 * 도메인 플로팅 — 비프로덕션 전용 사이트·채널 전환.
 * L-SectionShell 형제 내비·T-KioskStage·키오스크 검수 내비와 별개.
 * shiningcorp식 대형 원형 메뉴가 아님(연출지시서 R1 금지).
 */
export function DomainFloat() {
  const enabled = shouldShowDomainFloat();
  const { pathname } = useLocation();
  const panelId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const current = activeDomain(pathname);
  // 제품 UI처럼 보이지 않게 — 현재 도메인명이 아니라 개발 전용임을 드러낸다.
  const triggerLabel = '개발';
  const triggerTitle = current
    ? `사이트·채널 전환 (개발 전용) · 현재 ${current.label}`
    : '사이트·채널 전환 (개발 전용)';

  useEffect(() => {
    if (!enabled) return;
    setOpen(false);
  }, [pathname, enabled]);

  useEffect(() => {
    if (!enabled || !open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      const el = rootRef.current;
      if (el && e.target instanceof Node && !el.contains(e.target)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open, enabled]);

  if (!enabled) return null;

  const onKioskStart =
    pathname === '/jraum' || pathname === '/jraum/' || pathname === '/jraum/start';

  return (
    <aside
      ref={rootRef}
      aria-label="도메인 전환 (개발)"
      data-domain-float=""
      className={cn(
        'pointer-events-none fixed bottom-3 z-40 font-sans sm:bottom-4',
        // 키오스크 시작(톱니 설정)과 겹치지 않게 좌측으로
        onKioskStart ? 'left-3 sm:left-4' : 'right-3 sm:right-4',
      )}
    >
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        <nav
          id={panelId}
          className={cn(
            'flex w-40 flex-col gap-0.5 rounded-xl border border-border bg-card/95 p-1.5 shadow-sm backdrop-blur-sm',
            'origin-bottom-right transition-[opacity,transform] duration-[var(--duration-base)] ease-[var(--ease-out)]',
            open
              ? 'translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none invisible translate-y-1 scale-95 opacity-0',
          )}
          aria-label="사이트·채널"
          aria-hidden={!open}
        >
          <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            도메인
          </p>
          {DOMAINS.map((d) => {
            const active = current?.to === d.to;
            return (
              <Link
                key={d.to}
                to={d.to}
                tabIndex={open ? 0 : -1}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'min-h-10 rounded-lg px-2.5 py-2 text-sm font-medium',
                  'transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {d.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={triggerTitle}
          title={triggerTitle}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-dashed border-muted-foreground/45 bg-card/95 px-3.5 py-2',
            'text-sm font-semibold text-muted-foreground shadow-sm backdrop-blur-sm',
            'transition-[background-color,transform,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
            'hover:bg-muted hover:text-foreground active:scale-[0.98]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          )}
        >
          <span className="max-w-28 truncate">{triggerLabel}</span>
          <span
            aria-hidden
            className={cn(
              'transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
              open && 'rotate-180',
            )}
          >
            ▾
          </span>
        </button>
      </div>
    </aside>
  );
}
