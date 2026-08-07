import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CashCallNameField } from '@/components/kiosk/cash-call-name-field';
import { PricingSummary } from '@/components/kiosk/pricing-summary';
import { WalletBalanceChip } from '@/components/kiosk/wallet-balance-chip';
import { Button } from '@/components/ui/button';
import { quoteFixture } from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';

export function JraumReviewPage() {
  const navigate = useNavigate();
  const {
    paymentMethod,
    account,
    lines,
    callName,
    setCallName,
    setCashRequestId,
    setOrderNumber,
  } = useKioskSession();
  const [callError, setCallError] = useState<string | undefined>();

  useEffect(() => {
    if (!paymentMethod) navigate('/jraum/payment', { replace: true });
    if (lines.length === 0) navigate('/jraum/menu', { replace: true });
  }, [paymentMethod, lines.length, navigate]);

  const quote = quoteFixture(lines);
  const insufficient =
    paymentMethod === 'point' && account != null && account.balance < quote.total;
  const isCash = paymentMethod === 'cash';

  function submitPoint() {
    if (insufficient) return;
    setOrderNumber(`P-${Date.now().toString().slice(-6)}`);
    navigate('/jraum/processing');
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
    setOrderNumber(`C-${id.slice(-6)}`);
    navigate(`/jraum/cash-request/${id}`);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col gap-7 p-6 lg:p-10">
      <div>
        <p className="text-md font-medium text-area-jraum lg:text-lg">
          {isCash ? '현금 결제' : '포인트 결제'}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight lg:text-4xl">
          {isCash ? '카운터에서 결제할 금액을 확인해 주세요' : '포인트 주문을 확인해 주세요'}
        </h1>
        <span className="mt-4 block h-1.5 w-16 rounded-full bg-cta" aria-hidden />
        <p className="mt-3 text-lg text-muted-foreground">
          {isCash ? '주문 후 5분 동안 이 가격이 보장됩니다' : '포인트로 결제합니다'}
        </p>
      </div>

      <ul className="flex flex-col gap-3 rounded-2xl bg-muted/50 px-5 py-5">
        {lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-3 text-lg">
            <span>
              {l.name} × {l.quantity}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {(l.unitPrice * l.quantity).toLocaleString('ko-KR')}원
            </span>
          </li>
        ))}
      </ul>

      <PricingSummary
        total={quote.total}
        lines={[{ label: `메뉴 ${quote.lineCount}개`, amount: quote.total }]}
      />

      {paymentMethod === 'point' && account && (
        <div className="flex flex-col gap-2">
          <WalletBalanceChip balance={account.balance} insufficient={insufficient} />
          {insufficient && (
            <p role="alert" className="text-lg text-destructive-text">
              잔액이 부족합니다. 충전 후 다시 시도하거나 현금으로 주문해 주세요.
            </p>
          )}
        </div>
      )}

      {isCash && (
        <>
          <CashCallNameField value={callName} onChange={setCallName} error={callError} />
          <p className="text-base text-muted-foreground">
            카페지기가 현금을 받은 뒤에만 제조 주문이 시작됩니다.
          </p>
        </>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-4">
        {paymentMethod === 'point' ? (
          <Button variant="cta" size="lg" disabled={insufficient} onClick={submitPoint}>
            포인트로 주문하기
          </Button>
        ) : (
          <Button variant="cta" size="lg" onClick={submitCash}>
            현금으로 주문하기
          </Button>
        )}
        <Button variant="outline" size="lg" onClick={() => navigate('/jraum/menu')}>
          메뉴로 돌아가기
        </Button>
      </div>
    </div>
  );
}
