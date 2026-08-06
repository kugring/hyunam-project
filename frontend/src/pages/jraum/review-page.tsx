import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CashCallNameField } from '@/components/kiosk/cash-call-name-field';
import { PricingSummary } from '@/components/kiosk/pricing-summary';
import { WalletBalanceChip } from '@/components/kiosk/wallet-balance-chip';
import { Button } from '@/components/ui/button';
import { quoteFixture } from '@/jraum/kiosk-fixtures';
import { useKioskSession } from '@/jraum/kiosk-session';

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
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-lg flex-col gap-6 p-6">
      <div>
        <h1 className="text-3xl font-semibold">주문 확인</h1>
        <p className="mt-1 text-muted-foreground">
          {paymentMethod === 'point' ? '포인트로 결제합니다' : '현금 수납 요청을 보냅니다'}
        </p>
      </div>

      <ul className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
        {lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-3 text-base">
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
            <p role="alert" className="text-base text-destructive-text">
              잔액이 부족합니다. 충전 후 다시 시도하거나 현금으로 주문해 주세요.
            </p>
          )}
        </div>
      )}

      {paymentMethod === 'cash' && (
        <CashCallNameField value={callName} onChange={setCallName} error={callError} />
      )}

      <div className="mt-auto flex flex-col gap-2">
        {paymentMethod === 'point' ? (
          <Button size="lg" disabled={insufficient} onClick={submitPoint}>
            포인트 결제
          </Button>
        ) : (
          <Button size="lg" onClick={submitCash}>
            현금 주문 요청
          </Button>
        )}
        <Button variant="outline" size="md" onClick={() => navigate('/jraum/menu')}>
          메뉴로 돌아가기
        </Button>
      </div>
    </div>
  );
}
