import { useEffect, useId, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowUp, Coffee, Music2, Settings2, Store } from 'lucide-react';
import { ABOUT_LOCATION } from '@/features/church/content-fixtures';
import { useLayoutTheme } from '@/layouts/use-layout-theme';
import { cn } from '@/lib/utils';

type NavChild = { to: string; label: string };
type NavItem = {
  to: string;
  label: string;
  children: readonly NavChild[];
  isActive: (pathname: string) => boolean;
};

/** 주요 메뉴 + 호버 서브내비 (실제 라우트 기준 예시) */
const PRIMARY_NAV: readonly NavItem[] = [
  {
    to: '/church/about',
    label: '교회소개',
    isActive: (pathname) =>
      pathname === '/church/about' ||
      pathname.startsWith('/church/about/pastor') ||
      pathname.startsWith('/church/about/people') ||
      pathname.startsWith('/church/about/location'),
    children: [
      { to: '/church/about', label: '교회소개' },
      { to: '/church/about/pastor', label: '담임목사' },
      { to: '/church/about/people', label: '섬기는 사람들' },
      { to: '/church/about/location', label: '오시는길' },
    ],
  },
  {
    to: '/church/about/services',
    label: '예배안내',
    isActive: (pathname) =>
      pathname.startsWith('/church/about/services') || pathname.startsWith('/church/bulletins'),
    children: [
      { to: '/church/about/services', label: '예배 시간' },
      { to: '/church/bulletins', label: '금주의 주보' },
    ],
  },
  {
    to: '/church/sermons',
    label: '설교/말씀',
    isActive: (pathname) =>
      pathname.startsWith('/church/sermons') || pathname.startsWith('/church/special-events'),
    children: [
      { to: '/church/sermons', label: '주일설교' },
      { to: '/church/special-events', label: '특별말씀' },
    ],
  },
  {
    to: '/church/notices',
    label: '교회소식',
    isActive: (pathname) =>
      pathname.startsWith('/church/notices') ||
      pathname.startsWith('/church/community') ||
      pathname.startsWith('/church/galleries') ||
      pathname.startsWith('/church/resources'),
    children: [
      { to: '/church/notices', label: '공지사항' },
      { to: '/church/community', label: '자유게시판' },
      { to: '/church/galleries', label: '갤러리' },
      { to: '/church/resources', label: '자료실' },
    ],
  },
  {
    to: '/church/departments',
    label: '선교/사역',
    isActive: (pathname) =>
      pathname.startsWith('/church/departments') ||
      pathname.startsWith('/church/others') ||
      pathname.startsWith('/worship'),
    children: [
      { to: '/church/departments', label: '기관·부서' },
      { to: '/church/others', label: '기타 조직' },
      { to: '/worship', label: 'Worship' },
    ],
  },
] as const;

const FOOTER_LINKS = [
  { to: '/church/about', label: '교회소개' },
  { to: '/church/about/services', label: '예배안내' },
  { to: '/church/notices', label: '공지사항' },
  { to: '/church/about/location', label: '오시는길' },
  { to: '/church/manage', label: '관리' },
  { to: '/dev', label: '검수' },
] as const;

/** 레퍼런스 formMenu — 임시 톤(oklch) */
const QUICK_TONE = {
  charcoal: 'oklch(0.45 0.018 15)',
  rose: 'oklch(0.72 0.065 12)',
} as const;

/** 임시 검수·이동용 퀵 도크 */
const QUICK_LINKS = [
  {
    to: '/jraum',
    label: '제이라움',
    Icon: Coffee,
    tone: 'charcoal' as const,
  },
  {
    to: '/worship',
    label: '워십',
    Icon: Music2,
    tone: 'rose' as const,
  },
  {
    to: '/church/manage',
    label: '매니저',
    Icon: Settings2,
    tone: 'rose' as const,
  },
  {
    to: '/jraum/keeper',
    label: '카페지기',
    Icon: Store,
    tone: 'charcoal' as const,
  },
] as const;

function ChurchFooter() {
  return (
    <footer className="bg-[oklch(0.32_0.01_15)] text-primary-foreground/50">
      <div className="mx-auto w-full max-w-[96rem] px-6 py-16 lg:px-16 lg:pb-12 lg:pt-24">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/church" className="text-xl font-semibold text-primary-foreground/90">
            현암교회
          </Link>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary-foreground/40">
            {FOOTER_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="transition-opacity hover:text-primary-foreground hover:opacity-100">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 space-y-1 border-y border-primary-foreground/10 py-8 text-sm leading-relaxed">
          <p>{ABOUT_LOCATION.address}</p>
          <p>{ABOUT_LOCATION.transport}</p>
          <p>{ABOUT_LOCATION.parking}</p>
          <p className="pt-2 text-primary-foreground/35">문의 · 교회사무실 (예시) 02-0000-0000</p>
        </div>

        <div className="mt-6 flex flex-col gap-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>© 현암교회 all rights reserved.</p>
          <ul className="flex gap-4">
            <li>
              <Link to="/me" className="transition-opacity hover:text-primary-foreground">
                내 프로필
              </Link>
            </li>
            <li>
              <Link to="/jraum" className="transition-opacity hover:text-primary-foreground">
                제이라움
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

function ChurchQuickDock({ visible }: { visible: boolean }) {
  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <aside
      aria-label="빠른 바로가기"
      className={cn(
        'fixed right-3 bottom-8 z-[60] hidden flex-col items-center transition-[opacity,transform] duration-300 ease-out lg:flex',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
      )}
    >
      {QUICK_LINKS.map((item, index) => (
        <Link
          key={item.to}
          to={item.to}
          className={cn(
            'flex size-[5.3rem] flex-col items-center justify-center gap-1 rounded-full text-[13px] font-bold text-primary-foreground shadow-md transition-[transform,filter] duration-300 hover:-translate-y-0.5 hover:brightness-95',
            index > 0 && 'mt-2',
          )}
          style={{
            backgroundColor: item.tone === 'charcoal' ? QUICK_TONE.charcoal : QUICK_TONE.rose,
          }}
        >
          <item.Icon className="size-5 stroke-[1.75]" aria-hidden />
          {item.label}
        </Link>
      ))}
      <button
        type="button"
        onClick={scrollTop}
        aria-label="맨 위로"
        className="mt-3 flex size-14 items-center justify-center rounded-full bg-background text-foreground shadow-[0_0_10px_oklch(0_0_0_/_0.18)] transition-opacity hover:opacity-100"
      >
        <ArrowUp className="size-5 opacity-50" aria-hidden />
      </button>
    </aside>
  );
}

/**
 * 레퍼런스(shiningcorp) topNav 호버:
 * - mouseenter #topNav → wrap.on + top_nav_bg slideDown(200) + 전 열 top_nav_s fadeIn(300)
 * - mouseleave → 반대로 slideUp(300) / fadeOut(200)
 * @see https://associate1013.shiningcorp.com/index.php?device=pc&designkits=1
 */
export function ChurchLayout() {
  useLayoutTheme('church');
  const { pathname } = useLocation();
  const isHome = pathname === '/church' || pathname === '/church/';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const navId = useId();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  const openMenu = () => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setMenuOpen(true);
  };

  const closeMenu = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    // leave 직후 짧은 버퍼 — 서브링크 이동 시 깜빡임 방지
    closeTimer.current = window.setTimeout(() => setMenuOpen(false), 40);
  };

  const overHero = isHome && !scrolled;
  /** .on 상태: 메뉴 열림 또는 스크롤/하위페이지 → 어두운 글자 */
  const navOn = menuOpen || !overHero;

  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans text-foreground">
      <header className="fixed inset-x-0 top-0 z-50">
        {/* top_nav_bg — slideDown 200ms, 높이 240px */}
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-x-0 top-0 hidden overflow-hidden bg-background transition-[height] duration-200 ease-out lg:block',
            'border-t border-[oklch(0.9_0.005_15)] shadow-[0_12px_12px_-17px_oklch(0_0_0_/_0.25)]',
            menuOpen ? 'h-[240px]' : 'h-0 border-transparent shadow-none',
          )}
        />

        <div className="relative z-10 mx-auto flex h-24 max-w-[96rem] items-center justify-between px-6 lg:px-16">
          <Link
            to="/church"
            className={cn(
              'relative z-20 shrink-0 text-xl font-semibold tracking-tight transition-colors duration-200',
              navOn ? 'text-[oklch(0.42_0.02_15)]' : 'text-primary-foreground',
            )}
          >
            현암교회
          </Link>

          {/* #topNav — 이 영역에 들어올 때 전체 메가메뉴 오픈 */}
          <nav
            id={navId}
            className={cn(
              'absolute left-1/2 top-0 z-20 hidden w-full max-w-[56rem] -translate-x-1/2 lg:block',
              /* 열림 시 240px까지 히트영역 확장 — 서브·흰 패널 위에서도 leave 안 나게 */
              menuOpen ? 'h-[240px]' : 'h-24',
            )}
            aria-label="교회 주요 메뉴"
            onMouseEnter={openMenu}
            onMouseLeave={closeMenu}
          >
            <ul className="flex h-24 items-stretch justify-center">
              {PRIMARY_NAV.map((link) => {
                const active = link.isActive(pathname);
                return (
                  <li key={link.to} className="relative px-[35px]">
                    <Link
                      to={link.to}
                      aria-current={active ? 'page' : undefined}
                      aria-expanded={menuOpen}
                      aria-controls={`${navId}-panel`}
                      className={cn(
                        'flex h-24 items-center text-base font-semibold transition-colors duration-200',
                        navOn
                          ? 'text-[oklch(0.45_0.018_15)] hover:text-[oklch(0.72_0.065_12)]'
                          : 'text-primary-foreground hover:text-[oklch(0.72_0.065_12)]',
                      )}
                    >
                      {link.label}
                    </Link>

                    {/* top_nav_s — 각 상위 아래 열, 전부 동시 fadeIn 300ms */}
                    <ul
                      className={cn(
                        'absolute left-1/2 top-24 z-30 min-h-[165px] w-max min-w-[8.25rem] -translate-x-1/2 pt-1 text-center transition-[opacity,visibility] duration-300 ease-out',
                        menuOpen
                          ? 'visible opacity-100'
                          : 'invisible opacity-0',
                      )}
                    >
                      {link.children.map((child) => {
                        const childActive =
                          pathname === child.to || pathname.startsWith(`${child.to}/`);
                        return (
                          <li key={child.to}>
                            <Link
                              to={child.to}
                              className={cn(
                                'block py-[0.35em] text-base font-normal leading-[1.8] transition-colors duration-200',
                                childActive
                                  ? 'text-foreground'
                                  : 'text-[oklch(0.55_0.01_15)] hover:text-[oklch(0.28_0.01_15)]',
                              )}
                              onClick={() => setMenuOpen(false)}
                            >
                              {child.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* 모바일 */}
          <nav className="relative z-20 flex flex-wrap justify-end gap-x-3 gap-y-1 lg:hidden" aria-label="교회 주요 메뉴">
            {PRIMARY_NAV.map((link) => {
              const active = link.isActive(pathname);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'text-sm font-semibold transition-colors',
                    navOn
                      ? active
                        ? 'text-primary'
                        : 'text-muted-foreground'
                      : 'text-primary-foreground/90',
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* 스크린리더용 패널 랜드마크 (시각은 열별 ul) */}
        <div id={`${navId}-panel`} className="sr-only" aria-hidden={!menuOpen}>
          {menuOpen
            ? PRIMARY_NAV.flatMap((g) => g.children.map((c) => c.label)).join(', ')
            : null}
        </div>
      </header>

      <main className={cn('flex-1', !isHome && 'pt-24')}>
        <Outlet />
      </main>

      <ChurchQuickDock visible={!isHome || scrolled} />
      <ChurchFooter />
    </div>
  );
}
