import { OrderScreenDemo } from '@/components/kiosk/order-screen';
import type { CartLineItem } from '@/components/kiosk/cart-panel';
import type { MenuItem } from '@/components/kiosk/menu-grid';
import type { KioskCategory } from '@/components/kiosk/kiosk-header';

/* Figma 주문 화면 232:1433 구현. 시안 기준 프레임은 1180×820이다. */

const HOT = '/menu/americano-hot.png';
const COLD = '/menu/americano-cold.png';

const CATEGORIES: KioskCategory[] = [
  { id: 'coffee', label: '커피' },
  { id: 'noncoffee', label: '논커피' },
  { id: 'tea', label: '차' },
  { id: 'drink', label: '음료수' },
];

const coffee: MenuItem[] = [
  { id: 'c1', name: '뜨거운 아메리카노', price: 3500, temperature: 'hot', imageUrl: HOT, hasOptions: true },
  { id: 'c2', name: '차가운 아메리카노', price: 3500, temperature: 'cold', imageUrl: COLD, hasOptions: true },
  { id: 'c3', name: '뜨거운 카페라떼', price: 4000, temperature: 'hot', imageUrl: HOT, hasOptions: true },
  { id: 'c4', name: '차가운 카페라떼', price: 4000, temperature: 'cold', imageUrl: COLD, hasOptions: true },
  { id: 'c5', name: '뜨거운 바닐라라떼', price: 4500, temperature: 'hot', imageUrl: HOT, hasOptions: true },
  { id: 'c6', name: '차가운 바닐라라떼', price: 4500, temperature: 'cold', imageUrl: COLD, hasOptions: true },
  { id: 'c7', name: '뜨거운 카페모카', price: 4500, temperature: 'hot', imageUrl: HOT, hasOptions: true },
  { id: 'c8', name: '차가운 카페모카', price: 4500, temperature: 'cold', imageUrl: COLD, hasOptions: true },
];

const MENUS: Record<string, MenuItem[]> = {
  coffee,
  noncoffee: [
    { id: 'n1', name: '뜨거운 초코라떼', price: 4000, temperature: 'hot', imageUrl: HOT },
    { id: 'n2', name: '차가운 초코라떼', price: 4000, temperature: 'cold', imageUrl: COLD },
  ],
  tea: [{ id: 't1', name: '뜨거운 캐모마일', price: 3500, temperature: 'hot', imageUrl: HOT }],
  drink: [],
};

const INITIAL_LINES: CartLineItem[] = [
  { id: 'l1', name: '차가운 아메리카노', optionSummary: '기본 사이즈', temperature: 'cold', unitPrice: 3500, quantity: 1, imageUrl: COLD },
  { id: 'l2', name: '차가운 아메리카노', optionSummary: '기본 사이즈', temperature: 'cold', unitPrice: 3500, quantity: 1, imageUrl: COLD },
  { id: 'l3', name: '뜨거운 카페라떼', optionSummary: '라지 · 샷 추가', temperature: 'hot', unitPrice: 5000, quantity: 1, imageUrl: HOT },
  { id: 'l4', name: '소금빵', optionSummary: '판매 중지 확인용', unitPrice: 3000, quantity: 1, unavailable: true },
];

export function OrderScreenPage() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Figma 232:1433 기준. 카테고리를 바꾸면 메뉴가 갈리고, 메뉴를 누르면 장바구니에 담깁니다. 마지막 항목은 판매 중지
        상태라 결제가 막혀 있습니다. 아래 틀은 시안과 같은 1180×820 비율입니다.
      </p>

      {/*
        키오스크 실기기 폭을 흉내 내기 위한 검수용 틀이다.
        컴포넌트 자체는 폭을 고정하지 않으므로 틀 안에서 lg: 반응형이 그대로 동작한다.
      */}
      <div className="overflow-hidden rounded-xl border border-border">
        <div className="h-[820px] w-full font-kiosk">
          <OrderScreenDemo
            categories={CATEGORIES}
            menusByCategory={MENUS}
            initialLines={INITIAL_LINES}
            account={{ displayName: '김민서', balance: 92000 }}
          />
        </div>
      </div>
    </div>
  );
}
