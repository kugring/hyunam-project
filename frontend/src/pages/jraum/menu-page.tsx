import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChargeDialog } from '@/components/kiosk/charge-dialog';
import {
  CheckoutFlowDialog,
  type CheckoutPhase,
} from '@/components/kiosk/checkout-flow-dialog';
import { MenuOptionDialog } from '@/components/kiosk/menu-option-dialog';
import type { MenuItem } from '@/components/kiosk/menu-grid';
import { OrderScreen } from '@/components/kiosk/order-screen';
import {
  KIOSK_CATEGORIES,
  KIOSK_MENUS,
  KIOSK_OPTION_GROUPS,
} from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';
import { KioskStage } from '@/layouts/kiosk-stage';

type MenuLocationState = {
  openCharge?: boolean;
  openCheckout?: boolean;
  checkoutPhase?: CheckoutPhase;
  cashRequestId?: string;
};

/**
 * 키오스크 주문 풀스크린. 옵션·충전·결제 모달을 이 위에서 연다.
 */
export function JraumMenuPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { paymentMethod, account, lines, setLines, setCashRequestId } = useKioskSession();
  const [activeCategoryId, setActiveCategoryId] = useState(KIOSK_CATEGORIES[0]?.id ?? '');
  const [optionItem, setOptionItem] = useState<MenuItem | null>(null);
  const [chargeOpen, setChargeOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPhase, setCheckoutPhase] = useState<CheckoutPhase>('review');

  useEffect(() => {
    if (!paymentMethod) navigate('/jraum/start', { replace: true });
    if (paymentMethod === 'point' && !account) {
      navigate('/jraum/start', { replace: true, state: { openPin: true } });
    }
  }, [paymentMethod, account, navigate]);

  useEffect(() => {
    const state = location.state as MenuLocationState | null;
    if (!state) return;
    if (state.cashRequestId) setCashRequestId(state.cashRequestId);
    if (state.openCharge) setChargeOpen(true);
    if (state.openCheckout) {
      const phase = state.checkoutPhase ?? 'review';
      if (phase === 'review' && lines.length === 0) {
        navigate(location.pathname, { replace: true, state: null });
        return;
      }
      setCheckoutPhase(phase);
      setCheckoutOpen(true);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, setCashRequestId, lines.length]);

  const total = useMemo(
    () => lines.filter((l) => !l.unavailable).reduce((s, l) => s + l.unitPrice * l.quantity, 0),
    [lines],
  );

  return (
    <KioskStage variant="fill">
      <OrderScreen
        categories={KIOSK_CATEGORIES}
        activeCategoryId={activeCategoryId}
        onCategoryChange={setActiveCategoryId}
        menusByCategory={KIOSK_MENUS}
        onSelectItem={(item) => setOptionItem(item)}
        cartLines={lines}
        total={total}
        account={
          account ? { displayName: account.name, balance: account.balance } : undefined
        }
        onQuantityChange={(id, next) =>
          setLines((p) => p.map((l) => (l.id === id ? { ...l, quantity: next } : l)))
        }
        onRemove={(id) => setLines((p) => p.filter((l) => l.id !== id))}
        onCheckout={() => {
          setCheckoutPhase('review');
          setCheckoutOpen(true);
        }}
        onCharge={() => setChargeOpen(true)}
        onExit={() => navigate('/jraum/start')}
      />

      <MenuOptionDialog
        open={optionItem != null}
        onOpenChange={(open) => {
          if (!open) setOptionItem(null);
        }}
        item={optionItem}
        groups={KIOSK_OPTION_GROUPS}
        onAddToCart={({ item, quantity, unitPrice, optionSummary }) => {
          setLines((prev) => [
            ...prev,
            {
              id: `${item.id}-${Date.now()}`,
              name: item.name,
              optionSummary,
              temperature: item.temperature,
              unitPrice,
              quantity,
              imageUrl: item.imageUrl,
            },
          ]);
          setOptionItem(null);
        }}
      />

      <ChargeDialog
        open={chargeOpen}
        onOpenChange={setChargeOpen}
        paymentTotal={total}
      />

      <CheckoutFlowDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        initialPhase={checkoutPhase}
        onRequestCharge={() => setChargeOpen(true)}
        onFinished={() => navigate('/jraum/start', { replace: true })}
      />
    </KioskStage>
  );
}
