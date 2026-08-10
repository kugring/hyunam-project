import { NavLink, Outlet } from 'react-router-dom';
import { DomainFloat } from '@/layouts/domain-float';
import { KeeperTabBar } from '@/layouts/keeper-tab-bar';
import { useLayoutTheme } from '@/layouts/use-layout-theme';
import { KEEPER_NAV } from '@/features/jraum/keeper-nav';
import { cn } from '@/lib/utils';

/*
 * 카페지기 셸 (J-07b · D2·D5·D6)
 *
 * 주 사용 기기는 태블릿 가로(서서) + 휴대폰이다. `max-w-6xl` 데스크톱 중앙 정렬은
 * 폐기하고 화면을 꽉 쓴다.
 *   lg 이상 — 왼쪽 고정 사이드바(아이콘 + 4그룹)
 *   lg 미만 — 하단 탭바 4 + 「더보기」 Sheet (KeeperTabBar)
 *
 * 브랜드는 사이드바 상단 밴드 **하나**만 (D2: 도구 우선, 표면 재도색 없음).
 * 서체는 Pretendard 유지 — 데이터 표가 주 콘텐츠다.
 */

function SideNavLink({
  to,
  label,
  end,
  icon: Icon,
}: {
  to: string;
  label: string;
  end?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-base transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          // 활성 = 면 + 글자색 + 굵기 + 좌측 바. 색 단독 금지 (D5)
          isActive
            ? 'relative bg-muted font-semibold text-foreground before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-1 before:rounded-full before:bg-area-jraum before:content-[""]'
            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        )
      }
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {label}
    </NavLink>
  );
}

export function KeeperLayout() {
  useLayoutTheme('jraum');

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="flex min-h-dvh">
        <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-sidebar lg:flex">
          {/* 브랜드 밴드 — 이 채널에서 유일한 브랜드 요소 (D2) */}
          <div className="flex flex-col gap-0.5 border-b border-border bg-area-jraum px-5 py-4">
            <p className="text-xs font-medium tracking-[0.16em] text-primary-foreground/80 uppercase">
              Jraum
            </p>
            <p className="text-lg font-semibold text-primary-foreground">카페지기</p>
          </div>

          <nav aria-label="카페지기" className="flex flex-1 flex-col gap-5 overflow-y-auto p-3">
            {KEEPER_NAV.map((group) => (
              <div key={group.id} className="flex flex-col gap-1">
                <p className="px-3 pb-1 text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {group.label}
                </p>
                {group.items.map((item) => (
                  <SideNavLink key={item.to} {...item} />
                ))}
              </div>
            ))}
          </nav>
        </aside>

        {/* 폰에서는 하단 탭바 높이만큼 본문 아래 여백을 준다 */}
        <main className="min-w-0 flex-1 p-4 pb-24 lg:p-6 lg:pb-6">
          <Outlet />
        </main>
      </div>

      <KeeperTabBar />
      <DomainFloat />
    </div>
  );
}
