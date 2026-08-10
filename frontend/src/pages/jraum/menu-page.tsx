import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChargeDialog } from '@/components/kiosk/charge-dialog';
import {
  CheckoutFlowDialog,
  type CheckoutPhase,
} from '@/components/kiosk/checkout-flow-dialog';
import { MenuOptionDialog } from '@/components/kiosk/menu-option-dialog';
import type { MenuItem } from '@/components/kiosk/menu-grid';
import { IdleWarningDialog } from '@/components/kiosk/idle-warning-dialog';
import { OrderScreen } from '@/components/kiosk/order-screen';
import {
  KIOSK_CATEGORIES,
  KIOSK_MENUS,
  KIOSK_OPTION_GROUPS,
} from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';
import { useIdleReset } from '@/features/jraum/use-idle-reset';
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
  const {
    paymentMethod,
    account,
    lines,
    setLines,
    setCashRequestId,
    setPaymentMethod,
    setAccount,
    reset,
  } = useKioskSession();
  const [activeCategoryId, setActiveCategoryId] = useState(KIOSK_CATEGORIES[0]?.id ?? '');
  const [optionItem, setOptionItem] = useState<MenuItem | null>(null);
  const [chargeOpen, setChargeOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPhase, setCheckoutPhase] = useState<CheckoutPhase>('review');

  /*
   * F2 — 「주문 그만두고 처음으로」가 navigate만 하고 세션을 비우지 않았다.
   * 계정·잔액·장바구니가 그대로 남아 다음 손님에게 노출된다. 나가는 모든 경로에서
   * 초기화한다 (유휴 복귀·완료 후 복귀도 같은 함수를 쓴다).
   */
  const leaveToStart = useCallback(() => {
    reset();
    navigate('/jraum/start', { replace: true });
  }, [reset, navigate]);

  /*
   * F1 — 결제가 넘어간 뒤(처리중·수납 대기·완료)에는 타이머를 끈다.
   * 카페지기 수납을 기다리는 손님의 주문을 시스템이 스스로 취소하면 안 된다.
   */
  const idleEnabled = !(checkoutOpen && checkoutPhase !== 'review');
  const idle = useIdleReset({ enabled: idleEnabled, onTimeout: leaveToStart });

  /*
   * F5 (D3) — 잔액이 모자랄 때 장바구니를 유지한 채 현금으로 넘어간다.
   * 이전에는 「충전하기」만 남아, 현금으로 바꾸려면 전체 초기화뿐이라 담은 메뉴를
   * 다시 담아야 했다. 포인트 세션·계정은 파기하고 장바구니 줄만 남긴다 (흐름 §2).
   */
  const switchToCash = useCallback(() => {
    // 결제수단을 먼저 바꾼다. 반대 순서면 중간 상태가 (point, account=null)이라
    // 위 가드가 PIN 모달로 되돌려 보낸다 — 배칭에 기대지 않고 순서로 막는다.
    setPaymentMethod('cash');
    setAccount(null);
  }, [setAccount, setPaymentMethod]);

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
        onSwitchToCash={switchToCash}
        onExit={leaveToStart}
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
        /* F4 — 충전이 끝나면 결제 확인으로 되돌아간다. 잔액 부족 → 충전 흐름인데
           모달만 닫히면 손님이 「결제하기」를 다시 찾아 눌러야 했다. */
        onCharged={() => {
          setCheckoutPhase('review');
          setCheckoutOpen(true);
        }}
      />

      <CheckoutFlowDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        initialPhase={checkoutPhase}
        onPhaseChange={setCheckoutPhase}
        onRequestCharge={() => setChargeOpen(true)}
        onSwitchToCash={switchToCash}
        onFinished={leaveToStart}
      />

      <IdleWarningDialog
        open={idle.warning}
        secondsLeft={idle.secondsLeft}
        onStay={idle.stay}
        onLeave={leaveToStart}
      />
    </KioskStage>
  );
}
