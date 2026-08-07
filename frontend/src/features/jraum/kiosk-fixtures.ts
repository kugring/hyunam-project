import type { CartAccount, CartLineItem } from '@/components/kiosk/cart-panel';
import type { KioskCategory } from '@/components/kiosk/kiosk-header';
import type { MenuItem } from '@/components/kiosk/menu-grid';
import type { OptionGroup } from '@/components/kiosk/menu-option-dialog';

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
    { id: 'c5', name: '뜨거운 바닐라라떼', price: 4500, temperature: 'hot', imageUrl: HOT, hasOptions: true },
    { id: 'c6', name: '차가운 바닐라라떼', price: 4500, temperature: 'cold', imageUrl: COLD, hasOptions: true },
    { id: 'c7', name: '뜨거운 카푸치노', price: 4000, temperature: 'hot', imageUrl: HOT, hasOptions: true },
    { id: 'c8', name: '차가운 돌체라떼', price: 4500, temperature: 'cold', imageUrl: COLD, hasOptions: true },
  ],
  noncoffee: [
    { id: 'n1', name: '뜨거운 초코라떼', price: 4000, temperature: 'hot', imageUrl: HOT },
    { id: 'n2', name: '차가운 초코라떼', price: 4000, temperature: 'cold', imageUrl: COLD },
    { id: 'n3', name: '뜨거운 녹차라떼', price: 4000, temperature: 'hot', imageUrl: HOT },
    { id: 'n4', name: '차가운 녹차라떼', price: 4000, temperature: 'cold', imageUrl: COLD },
  ],
  tea: [
    { id: 't1', name: '뜨거운 캐모마일', price: 3500, temperature: 'hot', imageUrl: HOT },
    { id: 't2', name: '뜨거운 페퍼민트', price: 3500, temperature: 'hot', imageUrl: HOT },
    { id: 't3', name: '뜨거운 얼그레이', price: 3500, temperature: 'hot', imageUrl: HOT },
  ],
  drink: [
    { id: 'd1', name: '생수', price: 1000, imageUrl: COLD },
    { id: 'd2', name: '탄산수', price: 2000, imageUrl: COLD },
  ],
};

/** PIN 성공 fixture 계정. */
export const FIXTURE_POINT_ACCOUNT: CartAccount & { id: string } = {
  id: '41',
  displayName: '임재혁',
  balance: 92000,
};

export const INITIAL_CART: CartLineItem[] = [];

/**
 * 키오스크 옵션 그룹 mock (데이터모델 §5.3 OptionGroup·CafeOption).
 * UI 전용 — API 계약에 새 필드를 넣지 않는다. 실연동은 P7.
 */
export const KIOSK_OPTION_GROUPS: OptionGroup[] = [
  {
    id: 'temp',
    name: '온도',
    required: true,
    options: [
      { id: 'temp-hot', name: '뜨거움' },
      { id: 'temp-less-hot', name: '덜 뜨거움' },
      { id: 'temp-cold', name: '차가움' },
      { id: 'temp-less-cold', name: '덜 차가움' },
    ],
  },
  {
    id: 'size',
    name: '컵크기',
    required: true,
    options: [
      { id: 'size-m', name: '기본' },
      { id: 'size-l', name: '라지', extraPrice: 500 },
    ],
  },
  {
    id: 'shot',
    name: '샷조절',
    options: [
      { id: 'shot-default', name: '기본' },
      { id: 'shot-extra', name: '샷 추가', extraPrice: 500 },
    ],
  },
  {
    id: 'syrup',
    name: '시럽',
    multiple: true,
    options: [
      { id: 'syrup-none', name: '없음' },
      { id: 'syrup-vanilla', name: '바닐라', extraPrice: 300 },
      { id: 'syrup-hazel', name: '헤이즐넛', extraPrice: 300 },
    ],
  },
];

/** review 화면용 서버 견적 fixture — 화면에서 재계산하지 않고 표시만. */
export function quoteFixture(lines: CartLineItem[]): { total: number; lineCount: number } {
  const active = lines.filter((l) => !l.unavailable);
  return {
    total: active.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
    lineCount: active.reduce((s, l) => s + l.quantity, 0),
  };
}
