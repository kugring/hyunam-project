import { cn } from '@/lib/utils';
import { formatWon } from '@/lib/format';
import { TemperatureBadge, type Temperature } from '@/components/kiosk/temperature-badge';

/*
 * MenuCard / MenuGrid — Figma 주문 화면 232:1433 (155:5124)
 */

export type MenuItem = {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  temperature?: Temperature;
  hasOptions?: boolean;
};

export function MenuCard({ item, onSelect }: { item: MenuItem; onSelect: (item: MenuItem) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className={cn(
        /* J-06 면 무게: 결정 대상인 메뉴 카드가 이 화면에서 가장 또렷한 면이다.
           card 면 + 보더 + 눌림 그림자 (키오스크디자인 §5-1) */
        'group flex flex-col items-stretch rounded-xl border border-border bg-card p-2.5 text-left shadow-xs',
        'transition-[transform,opacity,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'active:scale-[0.97] active:opacity-95 active:shadow-sm',
        'focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2',
      )}
    >
      {/* 사진 자리는 표면 토큰. accent-foreground(글자색)를 면으로 쓰지 않는다 */}
      <div className="relative aspect-[200/180] w-full overflow-hidden rounded-lg bg-muted">
        {item.imageUrl ? (
          <img alt="" src={item.imageUrl} className="size-full object-cover transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out)] group-hover:scale-[1.03] group-active:scale-[1.01]" />
        ) : (
          <span className="flex size-full items-center justify-center text-sm text-muted-foreground">
            이미지 없음
          </span>
        )}
        {item.temperature && (
          <TemperatureBadge temperature={item.temperature} className="absolute top-3 left-3" />
        )}
      </div>

      <div className="flex flex-col px-1 pt-2.5 pb-1">
        <span className="text-lg text-foreground xl:text-2xl">{item.name}</span>
        <span className="text-lg font-semibold tabular-nums text-price xl:text-2xl">
          {formatWon(item.price)}
        </span>
      </div>
    </button>
  );
}

export function MenuGrid({
  items,
  onSelect,
  className,
}: {
  items: MenuItem[];
  onSelect: (item: MenuItem) => void;
  className?: string;
}) {
  if (items.length === 0) {
    return (
      <p className={cn('py-16 text-center text-lg text-muted-foreground', className)}>
        판매 중인 메뉴가 없습니다.
      </p>
    );
  }

  return (
    <div className={cn('grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6', className)}>
      {items.map((item) => (
        <MenuCard key={item.id} item={item} onSelect={onSelect} />
      ))}
    </div>
  );
}

/** Figma 카테고리_제목_박스 — 밝은 알약 + 두꺼운 로스트 보더 (232:1433) */
export function CategoryTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="w-fit rounded-full bg-card px-4 py-0 text-2xl border-6 border-foreground text-foreground">
      {children}
    </h2>
  );
}
