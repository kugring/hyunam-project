import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { KEEPER_MORE, KEEPER_TABBAR } from '@/features/jraum/keeper-nav';
import { cn } from '@/lib/utils';

/*
 * 카페지기 폰 하단 탭바 (J-07b · D6)
 *
 * 매장에서 서서 한 손으로 쓴다. 엄지가 닿는 화면 아래에 「지금」 4개를 두고,
 * 나머지 7개는 「더보기」 Sheet로 보낸다. 11칸 탭바는 만들지 않는다.
 *
 * 태블릿 가로(lg) 이상에서는 사이드바가 그 역할을 하므로 숨긴다.
 * `pb-[env(safe-area-inset-bottom)]`으로 홈 인디케이터를 피한다.
 */

const tabClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-xs',
    'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    // 활성은 색 하나가 아니라 면+글자색+굵기 (D5)
    isActive
      ? 'bg-muted font-semibold text-foreground'
      : 'text-muted-foreground hover:text-foreground',
  );

export function KeeperTabBar() {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const moreActive = KEEPER_MORE.some((g) => g.items.some((i) => pathname.startsWith(i.to)));

  return (
    <>
      <nav
        aria-label="카페지기 주요 화면"
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-1 border-t border-border bg-card px-2 pt-1 lg:hidden',
          'pb-[max(0.25rem,env(safe-area-inset-bottom))]',
        )}
      >
        {KEEPER_TABBAR.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={tabClass}>
            <Icon className="size-5" aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          className={cn(
            'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-xs',
            'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            moreActive
              ? 'bg-muted font-semibold text-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <MoreHorizontal className="size-5" aria-hidden />
          <span>더보기</span>
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto p-4" showClose>
          <SheetHeader>
            <SheetTitle>더보기</SheetTitle>
          </SheetHeader>
          <div className="mt-4 flex flex-col gap-5 pb-2">
            {KEEPER_MORE.map((group) => (
              <div key={group.id} className="flex flex-col gap-1">
                <p className="px-1 pb-1 text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {group.label}
                </p>
                {group.items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-12 items-center gap-3 rounded-lg px-3 text-base transition-colors',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        isActive
                          ? 'bg-muted font-semibold text-foreground'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )
                    }
                  >
                    <Icon className="size-5 shrink-0" aria-hidden />
                    {label}
                  </NavLink>
                ))}
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
