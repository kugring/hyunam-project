import { cn } from '@/lib/utils';
import { formatWon } from '@/lib/format';
import { TemperatureBadge, type Temperature } from '@/components/kiosk/temperature-badge';

/*
 * MenuCard / MenuGrid — Figma 주문 화면 232:1433의 "메뉴 선택 카드"(155:5124)
 *
 * 데이터 규칙
 *   품절·판매 중지 메뉴는 API 목록에서 제외된다 (현암교회-컴포넌트.md §2).
 *   따라서 이 컴포넌트에 품절 상태가 없다. 담아 둔 사이에 바뀐 항목을 표시하는
 *   책임은 CartPanel에 있다.
 *   `temperature`는 메뉴 필드가 아니라 선택 가능한 옵션의 대표값이다.
 *
 * 크기
 *   시안은 200×272(사진 180)이지만 고정 폭을 쓰지 않는다. 그리드가 폭을 정하고
 *   사진만 비율로 고정해, 좁은 화면에서 2열로 접혀도 그대로 성립한다.
 */

export type MenuItem = {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  temperature?: Temperature;
  /** 선택 시 옵션 모달을 띄워야 하는지 */
  hasOptions?: boolean;
};

export function MenuCard({ item, onSelect }: { item: MenuItem; onSelect: (item: MenuItem) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className={cn(
        'group flex flex-col items-stretch rounded-3xl text-left transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2',
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-muted shadow-xs">
        {item.imageUrl ? (
          <img alt=""
            src={item.imageUrl}
            className="size-full object-cover transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out)] group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-sm text-muted-foreground">
            이미지 없음
          </span>
        )}
        {item.temperature && <TemperatureBadge temperature={item.temperature} className="absolute top-3 left-3" />}
      </div>

      <div className="flex flex-col gap-1.5 px-1 py-3.5">
        <span className="text-xl text-foreground">{item.name}</span>
        <span className="text-xl font-medium text-area-jraum">{formatWon(item.price)}</span>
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
      <p className={cn('rounded-lg border border-border bg-card p-8 text-center text-md text-muted-foreground', className)}>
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

/** 시안의 "카테고리_제목_박스". 굵은 테두리 알약으로 현재 카테고리를 다시 알려 준다. */
export function CategoryTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="w-fit rounded-full border-4 border-foreground bg-card px-6 py-2 text-xl text-foreground">
      {children}
    </h2>
  );
}
