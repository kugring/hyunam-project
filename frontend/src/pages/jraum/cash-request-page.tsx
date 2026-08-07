import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CashRequestCountdown } from '@/components/kiosk/cash-request-countdown';
import { PricingSummary } from '@/components/kiosk/pricing-summary';
import { Button } from '@/components/ui/button';
import { quoteFixture } from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';

export function JraumCashRequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { callName, lines, cashRequestId, setOrderNumber } = useKioskSession();
  const [expired, setExpired] = useState(false);

  const expiresAt = useMemo(() => {
    const t = new Date();
    t.setMinutes(t.getMinutes() + 5);
    return t.toISOString();
  }, []);

  const quote = quoteFixture(lines);
  const requestId = id ?? cashRequestId;

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col gap-6 p-6 lg:p-10">
      <div className="text-center">
        <h1 className="text-3xl font-semibold lg:text-4xl">카운터에서 현금을 결제해 주세요</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          호출명 <span className="font-semibold text-foreground">{callName || '—'}</span>
          · 남은 시간 동안 요청 가격이 보장됩니다
        </p>
      </div>

      <CashRequestCountdown expiresAt={expiresAt} onExpire={() => setExpired(true)} />
      <PricingSummary
        total={quote.total}
        lines={[{ label: `메뉴 ${quote.lineCount}개`, amount: quote.total }]}
      />

      <p className="text-center font-sans text-sm text-muted-foreground">요청 번호 {requestId}</p>

      {expired ? (
        <p role="alert" className="text-center text-lg text-destructive-text">
          5분이 지나 가격 보장이 만료되었습니다. 처음부터 다시 주문해 주세요.
        </p>
      ) : (
        <p className="text-center text-lg text-muted-foreground">
          카페지기가 수납을 확인하면 주문이 확정됩니다. (P7 연동 · 지금은 검수용 버튼)
        </p>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-4">
        {!expired && (
          <Button
            size="lg"
            onClick={() => {
              setOrderNumber(`C-${String(requestId).slice(-6)}`);
              navigate('/jraum/complete');
            }}
          >
            수납 확인됨(검수)
          </Button>
        )}
        <Button variant="outline" size="lg" onClick={() => navigate('/jraum/start')}>
          처음으로
        </Button>
      </div>
    </div>
  );
}
