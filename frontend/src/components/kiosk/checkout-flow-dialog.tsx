import { useEffect, useMemo, useRef, useState } from 'react';
import { CashCallNameField } from '@/components/kiosk/cash-call-name-field';
import { CashRequestCountdown } from '@/components/kiosk/cash-request-countdown';
import { OrderResultPanel } from '@/components/kiosk/order-result-panel';
import { PricingSummary } from '@/components/kiosk/pricing-summary';
import { WalletBalanceChip } from '@/components/kiosk/wallet-balance-chip';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { quoteFixture } from '@/features/jraum/kiosk-fixtures';
import { isFixtureMode } from '@/lib/api/config';
import { useKioskSession } from '@/features/jraum/kiosk-session';
import { formatWon } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * CheckoutFlowDialog — 주문 위 결제 모달 흐름
 * phase: review → processing | cash-wait → complete
 */

export type CheckoutPhase = 'review' | 'processing' | 'cash-wait' | 'complete';

/*
 * 단계 전환 고지 (J-03)
 *   Radix Dialog는 **열릴 때** 제목을 읽는다. 같은 모달 안에서 phase가 바뀌면
 *   화면 내용이 통째로 갈리는데도 스크린리더는 아무 말도 하지 않는다.
 *   그래서 전환마다 polite 영역에 한 줄을 쓴다 (4.1.3 Status Messages).
 */
const PHASE_NOTICE: Record<CheckoutPhase, string> = {
  review: '',
  processing: '결제를 처리하고 있습니다. 잠시만 기다려 주세요.',
  'cash-wait': '카운터에서 현금을 결제해 주세요. 카페지기가 수납을 확인하면 주문이 확정됩니다.',
  complete: '주문이 접수되었습니다.',
};

export type CheckoutFlowDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 북마크 복원용 초기 phase. */
  initialPhase?: CheckoutPhase;
  /** 부모가 phase를 알아야 유휴 타이머를 끌 수 있다 (J-05 F1). */
  onPhaseChange?: (phase: CheckoutPhase) => void;
  onRequestCharge: () => void;
  /** 잔액 부족 시 장바구니를 유지한 채 현금으로 (J-05 F5 · D3). */
  onSwitchToCash?: () => void;
  onFinished: () => void;
};

export function CheckoutFlowDialog({
  open,
  onOpenChange,
  initialPhase = 'review',
  onPhaseChange,
  onRequestCharge,
  onSwitchToCash,
  onFinished,
}: CheckoutFlowDialogProps) {
  const {
    paymentMethod,
    account,
    lines,
    callName,
    setCallName,
    setCashRequestId,
    setOrderNumber,
    orderNumber,
    cashRequestId,
    reset,
  } = useKioskSession();

  const [phase, setPhase] = useState<CheckoutPhase>(initialPhase);
  const [callError, setCallError] = useState<string | undefined>();
  const [expired, setExpired] = useState(false);
  const [localCashId, setLocalCashId] = useState<string | null>(null);

  /*
   * 열릴 때만 리셋한다. cashRequestId를 deps에 두면 submitCash가 ID를 만드는
   * 순간 이 effect가 phase를 review로 되돌려 현금 경로가 진행 불가가 된다(J-06 FIX).
   * 북마크 복원(localCashId 초기값)은 열리는 시점의 값이면 충분하다.
   */
  const cashRequestIdRef = useRef(cashRequestId);
  cashRequestIdRef.current = cashRequestId;
  useEffect(() => {
    if (!open) return;
    setPhase(initialPhase);
    setCallError(undefined);
    setExpired(false);
    setLocalCashId(cashRequestIdRef.current);
  }, [open, initialPhase]);

  useEffect(() => {
    if (!open || phase !== 'processing') return;
    const id = window.setTimeout(() => setPhase('complete'), 1200);
    return () => window.clearTimeout(id);
  }, [open, phase]);

  /* 부모(유휴 타이머)에게 현재 단계를 알린다 */
  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;
  useEffect(() => {
    onPhaseChangeRef.current?.(phase);
  }, [phase]);

  const quote = quoteFixture(lines);
  const insufficient =
    paymentMethod === 'point' && account != null && account.balance < quote.total;
  const isCash = paymentMethod === 'cash';

  const expiresAt = useMemo(() => {
    if (phase !== 'cash-wait') return '';
    const t = new Date();
    t.setMinutes(t.getMinutes() + 5);
    return t.toISOString();
  }, [phase]);

  function submitPoint() {
    if (insufficient) return;
    setOrderNumber(`P-${Date.now().toString().slice(-6)}`);
    setPhase('processing');
  }

  function submitCash() {
    const name = callName.trim();
    if (!name) {
      setCallError('호출명을 입력해 주세요.');
      return;
    }
    setCallError(undefined);
    const id = String(Date.now());
    setCashRequestId(id);
    setLocalCashId(id);
    setOrderNumber(`C-${id.slice(-6)}`);
    setExpired(false);
    setPhase('cash-wait');
  }

  function confirmCashFixture() {
    const id = localCashId ?? cashRequestId;
    setOrderNumber(`C-${String(id).slice(-6)}`);
    setPhase('complete');
  }

  function finish() {
    reset();
    onOpenChange(false);
    onFinished();
  }

  /*
   * 현금 대기 중 이탈 = 요청 취소 (J-05 F3 · 흐름 §4).
   * 만료된 요청은 이미 EXPIRED라 취소할 것이 없다.
   */
  function cancelRequest() {
    const id = localCashId ?? cashRequestId;
    if (!expired && id) {
      // TODO(P7-02): cancelCashRequest(id) — 서버 CANCELLED 전이
      void id;
    }
    finish();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && phase === 'processing') return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        showClose={phase === 'review'}
        overlayClassName="bg-foreground/55"
        className={cn(
          'font-kiosk max-h-[min(94dvh,820px)] w-[min(94vw,560px)] max-w-none gap-0 overflow-y-auto',
          'rounded-[1.75rem] border-0 bg-card p-6 text-foreground shadow-lg sm:p-8',
        )}
        onPointerDownOutside={(e) => {
          if (phase === 'processing' || phase === 'cash-wait' || phase === 'complete') {
            e.preventDefault();
          }
        }}
        onEscapeKeyDown={(e) => {
          if (phase !== 'review') e.preventDefault();
        }}
      >
        {/* 단계 전환 고지 — 항상 마운트된 채로 내용만 바뀌어야 낭독된다 */}
        <p aria-live="polite" className="sr-only">
          {PHASE_NOTICE[phase]}
        </p>

        {phase === 'review' && (
          <div className="flex flex-col gap-5">
            <header className="flex flex-col gap-2 pr-8">
              <p className="text-lg font-medium text-area-jraum-text">
                {isCash ? '현금 결제' : '포인트 결제'}
              </p>
              <DialogTitle className="text-2xl font-semibold tracking-tight lg:text-3xl">
                주문을 확인해 주세요
              </DialogTitle>
              <DialogDescription className="text-base text-muted-foreground lg:text-lg">
                {isCash
                  ? '주문 후 5분 동안 이 가격이 보장됩니다'
                  : '확인 후 포인트가 바로 차감됩니다'}
              </DialogDescription>
            </header>

            <ul className="divide-y divide-border border-y border-border">
              {lines.map((l) => (
                <li
                  key={l.id}
                  className="flex items-baseline justify-between gap-4 py-3 text-lg"
                >
                  <span className="min-w-0">
                    <span className="font-medium">{l.name}</span>
                    <span className="ml-2 text-muted-foreground">× {l.quantity}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-price">
                    {formatWon(l.unitPrice * l.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <PricingSummary
              total={quote.total}
              lines={[{ label: `메뉴 ${quote.lineCount}개`, amount: quote.total }]}
              className="rounded-2xl bg-secondary/70 px-5 py-4"
            />

            {paymentMethod === 'point' && account && (
              <div className="flex flex-col gap-2">
                <WalletBalanceChip balance={account.balance} insufficient={insufficient} />
                {insufficient && (
                  <p role="alert" className="text-base text-destructive-text">
                    잔액이 부족합니다. 「충전하기」로 충전하거나 현금으로 주문해 주세요.
                  </p>
                )}
              </div>
            )}

            {isCash && (
              <div className="flex flex-col gap-3">
                <CashCallNameField value={callName} onChange={setCallName} error={callError} />
                <p className="text-base text-muted-foreground">
                  카페지기가 현금을 받은 뒤에만 제조가 시작됩니다
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {paymentMethod === 'point' ? (
                insufficient ? (
                  <>
                    <Button
                      variant="cta"
                      size="lg"
                      onClick={() => {
                        onOpenChange(false);
                        onRequestCharge();
                      }}
                    >
                      충전하기
                    </Button>
                    {/* F5 — 장바구니를 유지한 채 현금으로. 다시 담게 하지 않는다 */}
                    {onSwitchToCash && (
                      <Button variant="outline" size="lg" onClick={onSwitchToCash}>
                        현금으로 결제하기
                      </Button>
                    )}
                  </>
                ) : (
                  <Button variant="cta" size="lg" onClick={submitPoint}>
                    포인트로 주문하기
                  </Button>
                )
              ) : (
                <Button variant="cta" size="lg" onClick={submitCash}>
                  현금으로 주문하기
                </Button>
              )}
              <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
                메뉴로 돌아가기
              </Button>
            </div>
          </div>
        )}

        {phase === 'processing' && (
          <div className="flex flex-col items-center gap-8 py-6 text-center">
            <DialogTitle className="sr-only">결제 처리 중</DialogTitle>
            <DialogDescription className="sr-only">잠시만 기다려 주세요</DialogDescription>
            <div
              className="relative flex size-24 items-center justify-center rounded-full bg-area-jraum/15"
              aria-hidden
            >
              <span className="absolute inset-0 rounded-full bg-area-jraum/25 [animation:soft-pulse_1.4s_var(--ease-out)_infinite] motion-reduce:animate-none" />
              <span className="relative size-14 rounded-full bg-area-jraum" />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-3xl font-semibold tracking-tight">결제 처리 중</p>
              <p className="text-lg text-muted-foreground">잠시만 기다려 주세요</p>
            </div>
          </div>
        )}

        {phase === 'cash-wait' && (
          <div className="flex flex-col gap-6">
            <header className="flex flex-col items-center gap-2 text-center">
              <DialogTitle className="text-2xl font-semibold tracking-tight lg:text-3xl">
                카운터에서 결제해 주세요
              </DialogTitle>
              <DialogDescription className="text-lg text-muted-foreground">
                호출명{' '}
                <span className="font-semibold text-foreground">{callName || '이름 없음'}</span>
              </DialogDescription>
            </header>

            {expiresAt && (
              <CashRequestCountdown
                expiresAt={expiresAt}
                announce
                onExpire={() => setExpired(true)}
              />
            )}

            <div className="flex flex-col items-center gap-1 rounded-[1.75rem] bg-area-jraum px-6 py-8 text-center text-primary-foreground">
              <p className="text-base text-primary-foreground/80">결제 금액</p>
              <p className="text-5xl font-semibold tracking-tight tabular-nums">
                {formatWon(quote.total)}
              </p>
              <p className="mt-2 text-base text-primary-foreground/80">메뉴 {quote.lineCount}개</p>
            </div>

            {expired ? (
              <p role="alert" className="text-center text-lg text-destructive-text">
                5분이 지나 가격 보장이 만료되었습니다. 처음부터 다시 주문해 주세요.
              </p>
            ) : (
              <p className="text-center text-lg text-muted-foreground">
                카페지기가 수납을 확인하면 주문이 확정됩니다
              </p>
            )}

            <p className="text-center font-sans text-sm text-muted-foreground">
              요청 번호 {localCashId ?? cashRequestId}
            </p>

            <div className="flex flex-col gap-2">
              {/* 실연동에서는 카페지기 수납 확인이 소켓으로 온다 (J-03) */}
              {!expired && isFixtureMode() && (
                <Button variant="cta" size="lg" onClick={confirmCashFixture}>
                  수납 확인됨(검수)
                </Button>
              )}
              {/*
                F3 — 이전에는 라벨이 「처음으로」였고 세션만 비웠다. 손님은 취소된
                줄 알지만 CashOrderRequest는 WAITING으로 남아 카페지기 화면에
                유령 요청이 뜬다. 흐름 §4의 "사용자 취소 → CANCELLED"를 잇는다.
                실연동(P7-02)에서 cancelCashRequest(id)를 여기에 붙인다.
              */}
              <Button variant="outline" size="lg" onClick={cancelRequest}>
                {expired ? '처음으로' : '주문 취소하고 처음으로'}
              </Button>
            </div>
          </div>
        )}

        {phase === 'complete' && (
          <div className="py-2">
            <DialogTitle className="sr-only">주문 완료</DialogTitle>
            <DialogDescription className="sr-only">주문이 접수되었습니다</DialogDescription>
            <OrderResultPanel
              status="success"
              orderNumber={orderNumber ?? undefined}
              lines={lines.map((l) => ({ name: l.name, quantity: l.quantity }))}
              total={quote.total}
              queueAhead={2}
              autoReturnSeconds={8}
              onReturn={finish}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
