import { cn } from '@/lib/utils';

/*
 * KioskHeader — Figma 주문 화면 232:1433의 "주문 헤더"
 *
 * 카테고리는 `Tabs` 공통 컴포넌트를 쓰지 않는다. 공통 Tabs는 `bg-muted` 위에
 * 놓이는 콘텐츠 전환용이라 primary 색 헤더 위에서 대비가 무너진다.
 * 여기서는 헤더 배경 위 알약 네비게이션이라는 다른 패턴이다.
 *
 * 비활성 알약은 흰색 반투명 + 흰 테두리다. 배경이 primary 하나로 고정이라
 * 반투명 흰색의 실제 대비를 예측할 수 있어 성립하는 조합이다.
 * 선택 상태를 색만으로 전달하지 않도록 `aria-current`를 함께 세운다.
 */

export type KioskCategory = { id: string; label: string };

export function KioskHeader({
  categories,
  activeId,
  onSelect,
  className,
}: {
  categories: KioskCategory[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  return (
    <header className={cn('flex h-18 shrink-0 items-center justify-between gap-4 bg-primary pr-5 pl-6', className)}>
      <span className="shrink-0 text-3xl text-primary-foreground">Jraum</span>

      <nav aria-label="메뉴 카테고리" className="flex min-w-0 gap-4 overflow-x-auto">
        {categories.map((c) => {
          const active = c.id === activeId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c.id)}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'flex h-11 shrink-0 items-center justify-center rounded-full px-6 text-md transition-colors',
                active
                  ? 'bg-background text-primary shadow-xs'
                  : 'border-2 border-white/50 bg-white/30 text-primary-foreground backdrop-blur-[2px] hover:bg-white/40',
              )}
            >
              {c.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
