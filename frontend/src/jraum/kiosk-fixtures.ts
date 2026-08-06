import type { CartAccount, CartLineItem } from '@/components/kiosk/cart-panel';
import type { KioskCategory } from '@/components/kiosk/kiosk-header';
import type { MenuItem } from '@/components/kiosk/menu-grid';

const HOT = '/menu/americano-hot.png';
const COLD = '/menu/americano-cold.png';

export const KIOSK_CATEGORIES: KioskCategory[] = [
  { id: 'coffee', label: '커피' },
  { id: 'noncoffee', label: '논커피' },
  { id: 'tea', label: '차' },
  { id: 'drink', label: '음료수' },
];

export const KIOSK_MENUS: Record<string, MenuItem[]> = {
  coffee: [
    { id: 'c1', name: '뜨거운 아메리카노', price: 3500, temperature: 'hot', imageUrl: HOT, hasOptions: true },
    { id: 'c2', name: '차가운 아메리카노', price: 3500, temperature: 'cold', imageUrl: COLD, hasOptions: true },
    { id: 'c3', name: '뜨거운 카페라떼', price: 4000, temperature: 'hot', imageUrl: HOT, hasOptions: true },
    { id: 'c4', name: '차가운 카페라떼', price: 4000, temperature: 'cold', imageUrl: COLD, hasOptions: true },
  ],
  noncoffee: [
    { id: 'n1', name: '뜨거운 초코라떼', price: 4000, temperature: 'hot', imageUrl: HOT },
    { id: 'n2', name: '차가운 초코라떼', price: 4000, temperature: 'cold', imageUrl: COLD },
  ],
  tea: [{ id: 't1', name: '뜨거운 캐모마일', price: 3500, temperature: 'hot', imageUrl: HOT }],
  drink: [],
};

/** PIN 성공 fixture 계정. */
export const FIXTURE_POINT_ACCOUNT: CartAccount & { id: string } = {
  id: '41',
  displayName: '임재혁',
  balance: 92000,
};

export const INITIAL_CART: CartLineItem[] = [];

/** review 화면용 서버 견적 fixture — 화면에서 재계산하지 않고 표시만. */
export function quoteFixture(lines: CartLineItem[]): { total: number; lineCount: number } {
  const active = lines.filter((l) => !l.unavailable);
  return {
    total: active.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
    lineCount: active.reduce((s, l) => s + l.quantity, 0),
  };
}
