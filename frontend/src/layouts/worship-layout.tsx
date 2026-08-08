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
 *
 * **세 칸만 둔다.** 예전에는 '예배'와 '내 일정'이 따로 있었는데 둘 다 홈이 흡수했다 —
 * 달력이 예배와 가능 여부를 함께 보여주고 거기서 바로 입력한다. 레일에 남겨 두면
 * 같은 걸 두 군데서 하게 되고, 어느 쪽이 진짜인지 매번 고르게 된다.
 */
const RAIL: readonly RailItem[] = [
  { to: '/worship', label: '홈', icon: '◈', end: true },
  { to: '/worship/songs', label: '곡', icon: '♪' },
  { to: '/worship/teams', label: '팀', icon: '◎' },
];

export function WorshipLayout() {
  /*
   * 워십은 교회·제이라움과 분리된 셸이라 자기 팔레트를 쓰고, **다크가 기본**이다
   * (워십디자인 §4.1) — 연습실과 본당 조명이 어둡고, 밝은 화면은 무대에서 튄다.
   *
   * 셸을 벗어날 때 원래 모드로 되돌린다. 워십에 한 번 들어갔다 나왔다고 교회 포털이
   * 어두워져 있으면 안 된다.
   */
  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains('dark');
    root.dataset.theme = 'church';
    root.dataset.shell = 'worship';
    root.classList.add('dark');
    return () => {
      delete root.dataset.shell;
      if (!hadDark) root.classList.remove('dark');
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
