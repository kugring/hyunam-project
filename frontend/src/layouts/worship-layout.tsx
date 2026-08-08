import { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';

type RailItem = {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
};

/**
 * 워십 셸의 좌측 레일. 태블릿 가로가 기본이고 좁아지면 하단 탭바로 바뀐다.
 *
 * 깊이를 2단계 안에 두기로 해서 브레드크럼을 쓰지 않는다(디자인 §4.3).
 * 레일 자체가 현재 위치를 말해 준다.
 */
const RAIL: readonly RailItem[] = [
  { to: '/worship', label: '홈', icon: '🏠', end: true },
  { to: '/worship/teams', label: '예배', icon: '🗓' },
  { to: '/worship/songs', label: '곡', icon: '🎵' },
  { to: '/worship/me/schedule', label: '내 일정', icon: '✅' },
];

export function WorshipLayout() {
  // 워십은 교회·제이라움과 분리된 셸이라 자기 팔레트를 쓴다.
  useEffect(() => {
    document.documentElement.dataset.theme = 'church';
    document.documentElement.dataset.shell = 'worship';
    return () => {
      delete document.documentElement.dataset.shell;
    };
  }, []);

  return (
    <div
      data-shell="worship"
      className="flex min-h-dvh flex-col bg-[var(--worship-surface)] text-foreground sm:flex-row"
    >
      {/* 가로: 좌측 레일 / 세로·좁은 폭: 하단 탭바 */}
      <nav
        aria-label="워십 메뉴"
        className={cn(
          'order-2 flex shrink-0 items-stretch gap-1 border-t border-border bg-[var(--worship-panel)] p-2',
          'sm:order-1 sm:w-24 sm:flex-col sm:border-r sm:border-t-0 sm:py-4',
        )}
      >
        {RAIL.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                // 악기를 잡았다 놨다 하며 쓰므로 터치 타깃을 교회 셸보다 크게 잡는다.
                // flex-1은 하단 탭바(가로)에서 폭을 나눌 때만 쓴다. 세로 레일에서 켜두면
                // 항목이 화면 높이를 4등분해 200px 넘는 버튼이 된다.
                'flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2',
                'sm:flex-none',
                'text-xs font-medium transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-[var(--worship-item-hover-bg)] hover:text-foreground',
              )
            }
          >
            <span aria-hidden="true" className="text-lg leading-none">
              {item.icon}
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <main className="order-1 min-w-0 flex-1 sm:order-2">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
