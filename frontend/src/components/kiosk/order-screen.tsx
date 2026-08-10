import { useCallback, useEffect, useRef, useState } from 'react';
import { CartPanel, type CartAccount, type CartLineItem } from '@/components/kiosk/cart-panel';
import { KioskHeader, type KioskCategory } from '@/components/kiosk/kiosk-header';
import { CategoryTitle, MenuGrid, type MenuItem } from '@/components/kiosk/menu-grid';
import { prefersReducedMotion } from '@/styles/tokens/motion';

/*
 * OrderScreen — Figma 주문 화면 232:1433 전체
 *
 * 왼쪽 메뉴 패널 + 오른쪽 장바구니의 2패널 구조다.
 * 시안은 1180×820 가로 태블릿 기준이고, 그 폭이면 장바구니가 옆에 붙는다.
 * 좁은 화면에서는 세로로 쌓아 장바구니가 아래로 내려간다 — 키오스크 전용
 * 분기를 만들지 않고 같은 반응형 축으로 처리한다 (디자인토큰.md §3.2).
 *
 * 메뉴 목록은 카테고리 필터가 아니라 섹션 스택 + 패널 내부 스크롤이다.
 * 상단 뱃지는 해당 섹션으로 이동하고, 스크롤 위치로 활성 뱃지를 맞춘다.
 *
 * 상태는 이 컴포넌트가 들고 있지 않다. 장바구니 재검증과 가격 계산은 서버가
 * 하고 화면은 결과만 그린다. 화면에서 다시 계산하면 현금 요청의 5분 가격
 * 보장과 어긋난다.
 */

/** 카테고리 섹션 스크롤 상단 여유 — Tailwind `gap-5` / `scroll-mt-5` (1.25rem = 20px) */
const CATEGORY_SCROLL_OFFSET_PX = 20;

export type OrderScreenProps = {
  categories: KioskCategory[];
  activeCategoryId: string;
  onCategoryChange: (id: string) => void;
  /** 카테고리 id → 메뉴. 품절·판매 중지 항목은 서버에서 제외돼 온다. */
  menusByCategory: Record<string, MenuItem[]>;
  onSelectItem: (item: MenuItem) => void;
  cartLines: CartLineItem[];
  /** 서버가 계산한 합계. 화면에서 다시 더하지 않는다. */
  total: number;
  /** 포인트 경로에서만 넘긴다. 현금은 계정이 없다. */
  account?: CartAccount;
  onQuantityChange: (id: string, next: number) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  /** 포인트 잔액 부족 시 충전 흐름 */
  onCharge?: () => void;
  /** 잔액 부족 시 장바구니를 유지한 채 현금으로 (J-05 F5) */
  onSwitchToCash?: () => void;
  onExit?: () => void;
};

function scrollPanelToSection(
  container: HTMLElement,
  section: HTMLElement,
): void {
  const containerRect = container.getBoundingClientRect();
  const sectionRect = section.getBoundingClientRect();
  const nextTop =
    container.scrollTop +
    (sectionRect.top - containerRect.top) -
    CATEGORY_SCROLL_OFFSET_PX;
  container.scrollTo({
    top: Math.max(0, nextTop),
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

export function OrderScreen({
  categories,
  activeCategoryId,
  onCategoryChange,
  menusByCategory,
  onSelectItem,
  cartLines,
  total,
  account,
  onQuantityChange,
  onRemove,
  onCheckout,
  onCharge,
  onSwitchToCash,
  onExit,
}: OrderScreenProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Map<string, HTMLElement>>(new Map());
  const spyPausedUntil = useRef(0);
  const activeIdRef = useRef(activeCategoryId);
  activeIdRef.current = activeCategoryId;

  const setSectionRef = useCallback((id: string, node: HTMLElement | null) => {
    if (node) sectionRefs.current.set(id, node);
    else sectionRefs.current.delete(id);
  }, []);

  const handleCategorySelect = useCallback(
    (id: string) => {
      onCategoryChange(id);
      const container = scrollRef.current;
      const section = sectionRefs.current.get(id);
      if (!container || !section) return;
      spyPausedUntil.current = performance.now() + 600;
      scrollPanelToSection(container, section);
    },
    [onCategoryChange],
  );

  useEffect(() => {
    const root = scrollRef.current;
    if (!root || categories.length === 0) return;

    const pickActiveFromScroll = () => {
      if (performance.now() < spyPausedUntil.current) return;
      // 마지막 섹션이 짧아 상단에 못 붙을 때는 바닥 근처에서 마지막 뱃지 유지
      const nearBottom = root.scrollTop + root.clientHeight >= root.scrollHeight - 12;
      if (nearBottom) {
        const lastId = categories[categories.length - 1]?.id;
        if (lastId && lastId !== activeIdRef.current) onCategoryChange(lastId);
        return;
      }
      // scrollTo 목표와 동일하게 패널 상단 + gap-5 라인을 기준으로 활성 섹션을 고른다.
      const spyLine =
        root.getBoundingClientRect().top + CATEGORY_SCROLL_OFFSET_PX;
      let bestId = categories[0]?.id ?? '';
      let bestDist = Number.POSITIVE_INFINITY;
      for (const cat of categories) {
        const el = sectionRefs.current.get(cat.id);
        if (!el) continue;
        const dist = Math.abs(el.getBoundingClientRect().top - spyLine);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = cat.id;
        }
      }
      if (bestId && bestId !== activeIdRef.current) onCategoryChange(bestId);
    };

    const observer = new IntersectionObserver(
      () => {
        pickActiveFromScroll();
      },
      {
        root,
        // 상단 gap-5(20px) 오프셋과 맞춘 밴드. 실제 활성 판정은 pickActiveFromScroll.
        rootMargin: '-20px 0px -70% 0px',
        threshold: [0, 0.1, 0.25, 0.5, 1],
      },
    );

    for (const cat of categories) {
      const el = sectionRefs.current.get(cat.id);
      if (el) observer.observe(el);
    }

    // 초기·리사이즈에서도 한 번 맞춤
    pickActiveFromScroll();
    root.addEventListener('scroll', pickActiveFromScroll, { passive: true });

    return () => {
      observer.disconnect();
      root.removeEventListener('scroll', pickActiveFromScroll);
    };
  }, [categories, menusByCategory, onCategoryChange]);

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col">
        <KioskHeader
          categories={categories}
          activeId={activeCategoryId}
          onSelect={handleCategorySelect}
        />

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto bg-background"
          data-menu-scroll=""
        >
          <div className="flex flex-col gap-10 p-5">
            {categories.map((cat) => (
              <section
                key={cat.id}
                id={`kiosk-cat-${cat.id}`}
                data-category={cat.id}
                ref={(node) => setSectionRef(cat.id, node)}
                className="scroll-mt-5"
                aria-labelledby={`kiosk-cat-title-${cat.id}`}
              >
                <div className="flex flex-col gap-5">
                  <CategoryTitle>
                    <span id={`kiosk-cat-title-${cat.id}`}>{cat.label}</span>
                  </CategoryTitle>
                  <MenuGrid
                    items={menusByCategory[cat.id] ?? []}
                    onSelect={onSelectItem}
                  />
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      <CartPanel
        className="w-full shrink-0 lg:w-[360px]"
        lines={cartLines}
        total={total}
        account={account}
        onQuantityChange={onQuantityChange}
        onRemove={onRemove}
        onCheckout={onCheckout}
        onCharge={onCharge}
        onSwitchToCash={onSwitchToCash}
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
      menusByCategory={menusByCategory}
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
