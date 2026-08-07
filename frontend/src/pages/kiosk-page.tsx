import { useState } from 'react';
import { Section } from '@/pages/section';
import { Button } from '@/components/ui/button';
import { CartPanel, type CartLineItem } from '@/components/kiosk/cart-panel';
import { MenuGrid, type MenuItem } from '@/components/kiosk/menu-grid';
import { MenuOptionDialog, type OptionGroup } from '@/components/kiosk/menu-option-dialog';
import { OrderResultPanel } from '@/components/kiosk/order-result-panel';
import { PaymentMethodCard } from '@/components/kiosk/payment-method-card';
import { PinKeypad } from '@/components/kiosk/pin-keypad';
import { PricingSummary } from '@/components/kiosk/pricing-summary';
import { TemperatureBadge } from '@/components/kiosk/temperature-badge';
import { WalletBalanceChip } from '@/components/kiosk/wallet-balance-chip';

/*
 * 키오스크 컴포넌트 검수.
 * 실제 흐름 화면이 아니라 각 조각을 상태별로 늘어놓은 것이다.
 */

const MENU: MenuItem[] = [
  { id: 'm1', name: '따뜻한 아메리카노', price: 3500, temperature: 'hot', hasOptions: true },
  { id: 'm2', name: '차가운 아메리카노', price: 3500, temperature: 'cold', hasOptions: true },
  { id: 'm3', name: '카페라떼', price: 4000, temperature: 'hot', hasOptions: true },
  { id: 'm4', name: '소금빵', price: 3000 },
];

const OPTION_GROUPS: OptionGroup[] = [
  { id: 'temp', name: '온도', required: true, options: [{ id: 'hot', name: '뜨거움' }, { id: 'less-hot', name: '덜 뜨거움' }] },
  { id: 'size', name: '컵크기', required: true, options: [{ id: 'm', name: '기본' }, { id: 'l', name: '라지', extraPrice: 500 }] },
  { id: 'shot', name: '샷조절', options: [{ id: 'plus', name: '샷 추가', extraPrice: 500 }, { id: 'mild', name: '연하게' }] },
  { id: 'syrup', name: '시럽', multiple: true, options: [{ id: 'vanilla', name: '바닐라', extraPrice: 300 }, { id: 'caramel', name: '카라멜', extraPrice: 300 }] },
];

const INITIAL_CART: CartLineItem[] = [
  { id: 'c1', name: '차가운 아메리카노', optionSummary: '기본 사이즈', temperature: 'cold', unitPrice: 3500, quantity: 2 },
  { id: 'c2', name: '카페라떼', optionSummary: '라지 · 샷 추가', temperature: 'hot', unitPrice: 5000, quantity: 1 },
  { id: 'c3', name: '소금빵', unitPrice: 3000, quantity: 1, unavailable: true },
];

export function KioskPage() {
  const [cart, setCart] = useState(INITIAL_CART);
  const [optionItem, setOptionItem] = useState<MenuItem | null>(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | undefined>();

  const total = cart.filter((l) => !l.unavailable).reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  return (
    <div className="flex flex-col gap-10">
      <Section title="PaymentMethodCard" note="시작 화면(`/jraum/start`)에서 결제수단을 고른다. 주문자 유형 선택 화면은 없다.">
        <PaymentMethodCard onSelect={() => {}} />
      </Section>

      <Section title="PinKeypad" note="포인트는 PIN 단독으로 CafeAccount를 찾는다. 오류·잠금은 색만으로 전달하지 않는다.">
        <div className="flex flex-wrap gap-10">
          <PinKeypad value={pin} onChange={(v) => { setPin(v); setPinError(undefined); }} error={pinError} />
          <div className="flex flex-col gap-2">
            <Button variant="outline" size="sm" onClick={() => setPinError('PIN이 올바르지 않습니다. 다시 입력해 주세요.')}>
              오류 상태 보기
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setPin(''); setPinError(undefined); }}>
              초기화
            </Button>
          </div>
        </div>
      </Section>

      <Section title="WalletBalanceChip · TemperatureBadge">
        <div className="flex flex-wrap items-center gap-4">
          <WalletBalanceChip balance={92000} />
          <WalletBalanceChip balance={1200} insufficient />
          <TemperatureBadge temperature="hot" />
          <TemperatureBadge temperature="cold" />
        </div>
      </Section>

      <Section title="MenuGrid · CartPanel" note="장바구니에 판매 중지 항목이 섞이면 결제가 막힌다.">
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <MenuGrid items={MENU} onSelect={setOptionItem} />
          <div className="h-[520px] overflow-hidden rounded-lg border border-border">
            <CartPanel
              lines={cart}
              total={total}
              onQuantityChange={(id, next) => setCart((c) => c.map((l) => (l.id === id ? { ...l, quantity: next } : l)))}
              onRemove={(id) => setCart((c) => c.filter((l) => l.id !== id))}
              onCheckout={() => {}}
            />
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => setCart(INITIAL_CART)}>장바구니 초기화</Button>
      </Section>

      <Section title="MenuOptionDialog" note="필수 그룹을 고르기 전에는 담기 버튼이 막힌다. 메뉴 카드를 눌러 확인한다.">
        <p className="text-base text-muted-foreground">위 MenuGrid의 메뉴를 누르면 열립니다.</p>
        <MenuOptionDialog
          open={optionItem !== null}
          onOpenChange={(o) => !o && setOptionItem(null)}
          item={optionItem}
          groups={OPTION_GROUPS}
          onAddToCart={({ item, quantity }) =>
            setCart((c) => [...c, { id: `${item.id}-${Date.now()}`, name: item.name, unitPrice: item.price, quantity, temperature: item.temperature }])
          }
        />
      </Section>

      <Section title="PricingSummary">
        <div className="max-w-sm rounded-lg border border-border bg-card p-4">
          <PricingSummary
            lines={[
              { label: '주문 금액', amount: 12000 },
              { label: '주간 무료 1잔', amount: 3500, negative: true },
            ]}
            total={8500}
          />
        </div>
      </Section>

      <Section title="OrderResultPanel" note="승인 대기가 아니라 제조 대기와 앞선 팀 수를 표시한다.">
        <div className="rounded-lg border border-border bg-card">
          <OrderResultPanel
            status="success"
            lines={[{ name: '아이스 아메리카노 (L)', quantity: 1 }, { name: '따뜻한 카페라떼 (M)', quantity: 1 }]}
            total={9000}
            queueAhead={2}
            autoReturnSeconds={999}
            onReturn={() => {}}
          />
        </div>
      </Section>
    </div>
  );
}
