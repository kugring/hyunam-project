import { useMemo, useState } from 'react';
import { CartPanel, type CartAccount, type CartLineItem } from '@/components/kiosk/cart-panel';
import { KioskHeader, type KioskCategory } from '@/components/kiosk/kiosk-header';
import { CategoryTitle, MenuGrid, type MenuItem } from '@/components/kiosk/menu-grid';

/*
 * OrderScreen — Figma 주문 화면 232:1433 전체
 *
 * 왼쪽 메뉴 패널 + 오른쪽 장바구니의 2패널 구조다.
 * 시안은 1180×820 가로 태블릿 기준이고, 그 폭이면 장바구니가 옆에 붙는다.
 * 좁은 화면에서는 세로로 쌓아 장바구니가 아래로 내려간다 — 키오스크 전용
 * 분기를 만들지 않고 같은 반응형 축으로 처리한다 (디자인토큰.md §3.2).
 *
 * 상태는 이 컴포넌트가 들고 있지 않다. 장바구니 재검증과 가격 계산은 서버가
 * 하고 화면은 결과만 그린다. 화면에서 다시 계산하면 현금 요청의 5분 가격
 * 보장과 어긋난다.
 */

export type OrderScreenProps = {
  categories: KioskCategory[];
  activeCategoryId: string;
  onCategoryChange: (id: string) => void;
  /** 현재 카테고리의 메뉴. 품절·판매 중지 항목은 서버에서 제외돼 온다. */
  items: MenuItem[];
  onSelectItem: (item: MenuItem) => void;
  cartLines: CartLineItem[];
  /** 서버가 계산한 합계. 화면에서 다시 더하지 않는다. */
  total: number;
  /** 포인트 경로에서만 넘긴다. 현금은 계정이 없다. */
  account?: CartAccount;
  onQuantityChange: (id: string, next: number) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  onExit?: () => void;
};

export function OrderScreen({
  categories,
  activeCategoryId,
  onCategoryChange,
  items,
  onSelectItem,
  cartLines,
  total,
  account,
  onQuantityChange,
  onRemove,
  onCheckout,
  onExit,
}: OrderScreenProps) {
  const activeLabel = useMemo(
    () => categories.find((c) => c.id === activeCategoryId)?.label ?? '',
    [categories, activeCategoryId],
  );

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col">
        <KioskHeader categories={categories} activeId={activeCategoryId} onSelect={onCategoryChange} />

        <div className="flex-1 overflow-y-auto bg-background">
          <div className="flex flex-col gap-5 p-5">
            <CategoryTitle>{activeLabel}</CategoryTitle>
            <MenuGrid items={items} onSelect={onSelectItem} />
          </div>
        </div>
      </div>

      <CartPanel
        className="w-full shrink-0 lg:w-90"
        lines={cartLines}
        total={total}
        account={account}
        onQuantityChange={onQuantityChange}
        onRemove={onRemove}
        onCheckout={onCheckout}
        onExit={onExit}
      />
    </div>
  );
}

/** 갤러리·데모용 상태 보유 래퍼. 실제 화면에서는 서버 상태를 연결한다. */
export function OrderScreenDemo({
  categories,
  menusByCategory,
  initialLines,
  account,
}: {
  categories: KioskCategory[];
  menusByCategory: Record<string, MenuItem[]>;
  initialLines: CartLineItem[];
  account?: CartAccount;
}) {
  const [activeCategoryId, setActiveCategoryId] = useState(categories[0]?.id ?? '');
  const [lines, setLines] = useState(initialLines);

  // 데모에서만 화면에서 더한다. 실제로는 서버 계산값을 받는다.
  const total = lines.filter((l) => !l.unavailable).reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  return (
    <OrderScreen
      categories={categories}
      activeCategoryId={activeCategoryId}
      onCategoryChange={setActiveCategoryId}
      items={menusByCategory[activeCategoryId] ?? []}
      onSelectItem={(item) =>
        setLines((prev) => {
          const existing = prev.find((l) => l.name === item.name);
          if (existing) {
            return prev.map((l) => (l.id === existing.id ? { ...l, quantity: l.quantity + 1 } : l));
          }
          return [
            ...prev,
            {
              id: `${item.id}-${Date.now()}`,
              name: item.name,
              optionSummary: '기본 사이즈',
              temperature: item.temperature,
              unitPrice: item.price,
              quantity: 1,
              imageUrl: item.imageUrl,
            },
          ];
        })
      }
      cartLines={lines}
      total={total}
      account={account}
      onQuantityChange={(id, next) => setLines((p) => p.map((l) => (l.id === id ? { ...l, quantity: next } : l)))}
      onRemove={(id) => setLines((p) => p.filter((l) => l.id !== id))}
      onCheckout={() => {}}
      onExit={() => setLines([])}
    />
  );
}
